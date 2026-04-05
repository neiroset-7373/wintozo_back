import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { COOKIE_NAME, JWT_SECRET, isProd } from "../config.js";
import { HttpError } from "./httpError.js";

export function signTokenPayload(user) {
  return {
    sub: user.numericId,
    u: user.username,
    role: user.role,
  };
}

export function attachJwtCookie(res, token) {
  const secure = isProd;
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    maxAge: 30 * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

export function clearJwtCookie(res) {
  const secure = isProd;
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure,
    sameSite: secure ? "none" : "lax",
    path: "/",
  });
}

export async function optionalAuth(req, _res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) {
      req.user = null;
      return next();
    }
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findOne({ numericId: decoded.sub });
    if (!user) {
      req.user = null;
      return next();
    }
    if (user.isBannedNow()) {
      req.user = null;
      return next();
    }
    await User.updateOne({ _id: user._id }, { $set: { lastActive: new Date() } });
    req.user = user;
    next();
  } catch {
    req.user = null;
    next();
  }
}

export async function requireAuth(req, _res, next) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    return next(new HttpError(401, "Требуется вход"));
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findOne({ numericId: decoded.sub });
    if (!user) {
      return next(new HttpError(401, "Сессия недействительна"));
    }
    if (user.isBannedNow()) {
      return next(new HttpError(403, "Аккаунт заблокирован"));
    }
    await User.updateOne({ _id: user._id }, { $set: { lastActive: new Date() } });
    req.user = user;
    next();
  } catch (e) {
    console.warn("[auth] JWT verify failed:", e.message);
    return next(new HttpError(401, "Сессия недействительна"));
  }
}
