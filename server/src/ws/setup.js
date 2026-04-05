import { WebSocketServer } from "ws";
import jwt from "jsonwebtoken";
import { COOKIE_NAME, JWT_SECRET } from "../config.js";
import { User } from "../models/User.js";
import { setRealtimeBroadcast } from "../realtime.js";
import { isAllowedTheme, assertValidThemeForUser, assertDeviceRequired } from "../services/themes.js";
import { buildUiProfile } from "../services/userSync.js";

function parseCookieHeader(header) {
  const out = {};
  if (!header) return out;
  header.split(";").forEach((part) => {
    const i = part.indexOf("=");
    if (i === -1) return;
    const k = part.slice(0, i).trim();
    let v = part.slice(i + 1).trim();
    try {
      v = decodeURIComponent(v);
    } catch {
      /* ignore */
    }
    out[k] = v;
  });
  return out;
}

function extractToken(req) {
  const cookies = parseCookieHeader(req.headers.cookie);
  if (cookies[COOKIE_NAME]) return cookies[COOKIE_NAME];
  try {
    const host = req.headers.host || "localhost";
    const u = new URL(req.url || "/", `http://${host}`);
    return u.searchParams.get("token") || u.searchParams.get("access_token");
  } catch {
    return null;
  }
}

/** ws -> { numericId, username } */
const meta = new WeakMap();
/** numericId -> Set<WebSocket> */
const socketsByUser = new Map();

function addSocket(uid, ws) {
  if (!socketsByUser.has(uid)) socketsByUser.set(uid, new Set());
  socketsByUser.get(uid).add(ws);
}

function removeSocket(uid, ws) {
  const set = socketsByUser.get(uid);
  if (!set) return;
  set.delete(ws);
  if (set.size === 0) socketsByUser.delete(uid);
}

function broadcast(obj) {
  const s = JSON.stringify(obj);
  for (const set of socketsByUser.values()) {
    for (const ws of set) {
      if (ws.readyState === 1) {
        try {
          ws.send(s);
        } catch (e) {
          console.warn("[ws] broadcast send:", e.message);
        }
      }
    }
  }
}

function sendToUser(targetUid, obj) {
  const set = socketsByUser.get(targetUid);
  if (!set) return;
  const s = JSON.stringify(obj);
  for (const ws of set) {
    if (ws.readyState === 1) {
      try {
        ws.send(s);
      } catch (e) {
        console.warn("[ws] sendToUser:", e.message);
      }
    }
  }
}

function onlineNumericIds() {
  return [...socketsByUser.keys()];
}

export function setupWebSocket(server) {
  const wss = new WebSocketServer({ server, path: "/ws" });

  setRealtimeBroadcast(broadcast);

  const interval = setInterval(() => {
    wss.clients.forEach((ws) => {
      if (!meta.has(ws)) return;
      if (ws.isAlive === false) {
        ws.terminate();
        return;
      }
      ws.isAlive = false;
      try {
        ws.ping();
      } catch {
        /* ignore */
      }
    });
  }, 30000);

  wss.on("close", () => clearInterval(interval));

  wss.on("connection", async (ws, req) => {
    ws.isAlive = true;
    ws.on("pong", () => {
      ws.isAlive = true;
    });

    const token = extractToken(req);
    if (!token) {
      ws.close(4001, "auth required");
      return;
    }

    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (e) {
      console.warn("[ws] jwt:", e.message);
      ws.close(4002, "invalid token");
      return;
    }

    const user = await User.findOne({ numericId: decoded.sub });
    if (!user || user.isBannedNow()) {
      ws.close(4003, "forbidden");
      return;
    }

    if (!user.theme || !isAllowedTheme(user.theme)) {
      ws.close(4004, "theme required");
      return;
    }

    meta.set(ws, { numericId: user.numericId, username: user.username });
    addSocket(user.numericId, ws);

    const syncPayload = {
      event: "sync",
      theme: user.theme,
      device: user.device,
      goldNickname: buildUiProfile(user).goldNickname,
      subscription: buildUiProfile(user).subscription,
      ui: buildUiProfile(user),
    };

    try {
      ws.send(JSON.stringify(syncPayload));
    } catch (e) {
      console.warn("[ws] sync send:", e.message);
    }

    broadcast({
      event: "online",
      users: onlineNumericIds(),
    });

    ws.on("message", async (raw) => {
      let msg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const type = msg.type || msg.event;
      const uid = meta.get(ws)?.numericId;
      if (!uid) return;

      if (type === "ping" || type === "heartbeat") {
        try {
          ws.send(JSON.stringify({ event: "pong", t: Date.now() }));
        } catch {
          /* ignore */
        }
        return;
      }

      if (type === "typing") {
        broadcast({
          event: "typing",
          fromNumericId: uid,
          channelSlug: msg.channelSlug ?? null,
          toUserId: msg.toUserId ?? null,
          typing: Boolean(msg.typing),
        });
        return;
      }

      if (type === "theme:update") {
        const u = await User.findOne({ numericId: uid });
        if (!u) return;
        try {
          assertValidThemeForUser(u, String(msg.theme || ""));
          u.theme = String(msg.theme);
          await u.save();
        } catch (e) {
          const code = e.status || 400;
          ws.send(JSON.stringify({ event: "error", message: e.message, code }));
          return;
        }
        const ui = buildUiProfile(u);
        ws.send(JSON.stringify({ event: "theme:update", ok: true, ui }));
        broadcast({
          event: "theme:update",
          fromNumericId: uid,
          ui,
        });
        return;
      }

      if (type === "device:update") {
        const u = await User.findOne({ numericId: uid });
        if (!u) return;
        try {
          u.device = assertDeviceRequired(msg.device);
        } catch (e) {
          ws.send(JSON.stringify({ event: "error", message: e.message, code: e.status || 400 }));
          return;
        }
        await u.save();
        const ui = buildUiProfile(u);
        ws.send(JSON.stringify({ event: "device:update", ok: true, ui }));
        broadcast({
          event: "device:update",
          fromNumericId: uid,
          ui,
        });
        return;
      }

      const callTypes = ["call:start", "call:offer", "call:answer", "call:ice-candidate", "call:end"];
      if (callTypes.includes(type)) {
        const target = Number(msg.targetUserId);
        if (!Number.isFinite(target)) {
          ws.send(JSON.stringify({ event: "error", message: "targetUserId required" }));
          return;
        }
        const envelope = {
          event: type,
          fromNumericId: uid,
          targetUserId: target,
          payload: msg.payload ?? null,
          sdp: msg.sdp,
          candidate: msg.candidate,
        };
        sendToUser(target, envelope);
        return;
      }
    });

    ws.on("close", () => {
      const m = meta.get(ws);
      meta.delete(ws);
      if (m) {
        removeSocket(m.numericId, ws);
        broadcast({
          event: "disconnect",
          userId: m.numericId,
        });
        broadcast({
          event: "online",
          users: onlineNumericIds(),
        });
      }
    });

    ws.on("error", (err) => {
      console.warn("[ws] socket error:", err.message);
    });
  });

  wss.on("error", (err) => {
    console.error("[ws] server error:", err);
  });

  return wss;
}
