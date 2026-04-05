import { Router } from "express";
import { Message } from "../models/Message.js";
import { User } from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/httpError.js";
import { canPostToChannel, isKnownChannel } from "../services/channels.js";
import { applyBattlePointsForMessage } from "../services/battleWeek.js";
import { tryHandleAdminCommand } from "../services/commands.js";
import { emitRealtime } from "../realtime.js";

const router = Router();

function serializeMessage(m) {
  const o = m?.toObject ? m.toObject() : m;
  return {
    id: String(o._id),
    fromNumericId: o.fromNumericId,
    toNumericId: o.toNumericId,
    channelSlug: o.channelSlug,
    type: o.type,
    text: o.text,
    attachments: o.attachments,
    meta: o.meta,
    createdAt: o.createdAt,
  };
}

router.get(
  "/channel/:slug",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { slug } = req.params;
    if (!isKnownChannel(slug)) {
      throw new HttpError(404, "Канал не найден");
    }
    const limit = Math.min(Number(req.query.limit) || 80, 200);
    const items = await Message.find({ channelSlug: slug })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    res.json({ messages: items.reverse().map(serializeMessage) });
  })
);

router.get(
  "/:userId",
  requireAuth,
  asyncHandler(async (req, res) => {
    const peerId = Number(req.params.userId);
    if (!Number.isFinite(peerId)) {
      throw new HttpError(400, "Некорректный userId");
    }
    const me = req.user.numericId;
    const limit = Math.min(Number(req.query.limit) || 80, 200);

    const items = await Message.find({
      channelSlug: null,
      $or: [
        { fromNumericId: me, toNumericId: peerId },
        { fromNumericId: peerId, toNumericId: me },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    res.json({ messages: items.reverse().map(serializeMessage) });
  })
);

router.post(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.user;
    const { toUserId, channelSlug, type, text, attachmentUrls } = req.body;

    const msgType = ["text", "voice", "video", "file", "call"].includes(type) ? type : "text";
    const bodyText = typeof text === "string" ? text : "";

    const cmd = await tryHandleAdminCommand(bodyText, user);
    if (cmd.ok && cmd.skipMessage) {
      return res.json({
        command: true,
        reply: cmd.reply || "",
      });
    }

    let channel = channelSlug ? String(channelSlug) : null;
    const toNum = toUserId != null ? Number(toUserId) : null;

    if (channel && toNum) {
      throw new HttpError(400, "Укажите либо канал, либо личку");
    }

    if (channel) {
      if (!isKnownChannel(channel)) {
        throw new HttpError(404, "Канал не найден");
      }
      if (!canPostToChannel(user, channel)) {
        throw new HttpError(403, "Нет права писать в этот канал");
      }
    } else {
      if (!Number.isFinite(toNum)) {
        throw new HttpError(400, "Для лички укажите toUserId");
      }
      if (toNum === user.numericId) {
        throw new HttpError(400, "Нельзя писать самому себе");
      }
      const peer = await User.findOne({ numericId: toNum });
      if (!peer) {
        throw new HttpError(404, "Собеседник не найден");
      }
    }

    const attachments = [];
    if (Array.isArray(attachmentUrls)) {
      for (const u of attachmentUrls.slice(0, 10)) {
        if (typeof u === "string" && u.startsWith("/uploads/")) {
          attachments.push({ url: u, mime: "", originalName: "" });
        }
      }
    }

    const doc = await Message.create({
      fromNumericId: user.numericId,
      toNumericId: channel ? null : toNum,
      channelSlug: channel,
      type: msgType,
      text: bodyText,
      attachments,
    });

    await applyBattlePointsForMessage(user.numericId, msgType);

    const payload = serializeMessage(doc);
    emitRealtime({ event: "message", message: payload });

    res.status(201).json({ message: payload });
  })
);

export default router;
