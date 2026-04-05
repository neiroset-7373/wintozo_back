import { Router } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { nextUserNumericId } from "../services/userIds.js";
import { JWT_SECRET, JWT_EXPIRES } from "../config.js";
import {
  attachJwtCookie,
  clearJwtCookie,
  requireAuth,
  signTokenPayload,
} from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/httpError.js";
import { CHANNEL_SLUGS } from "../services/channels.js";
import {
  isAllowedTheme,
  isPremiumTheme,
  assertDeviceRequired,
  normalizeDevice,
} from "../services/themes.js";

const router = Router();

function normalizeUsername(body) {
  const raw = body.username ?? body.nickname ?? body.login;
  if (typeof raw !== "string") return "";
  return raw.trim().toLowerCase();
}

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const username = normalizeUsername(req.body);
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const emoji = typeof req.body.emoji === "string" && req.body.emoji.trim() ? req.body.emoji.trim().slice(0, 8) : "🙂";
    const themeRaw = typeof req.body.theme === "string" ? req.body.theme.trim() : "";

    if (!isAllowedTheme(themeRaw)) {
      throw new HttpError(400, "Тема обязательна: выберите из списка на шаге «Тема»");
    }
    if (isPremiumTheme(themeRaw)) {
      throw new HttpError(403, "Розовая тема доступна только с Wintozo Pro");
    }

    const deviceNorm = assertDeviceRequired(req.body.device);

    if (!/^[a-z0-9_]{2,32}$/i.test(username)) {
      throw new HttpError(400, "Никнейм: 2–32 символа, буквы, цифры, _");
    }
    if (password.length < 6) {
      throw new HttpError(400, "Пароль не короче 6 символов");
    }

    const exists = await User.findOne({ username });
    if (exists) {
      throw new HttpError(409, "Такой никнейм уже занят");
    }

    const numericId = await nextUserNumericId();
    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      numericId,
      username,
      passwordHash,
      emoji,
      theme: themeRaw,
      device: deviceNorm,
      role: "user",
      battleScore: 0,
      battle: { periodStart: new Date(), weekScore: 0, periodBadge: false, lastAwardPeriodId: "" },
      goldNicknameEnabled: false,
      subscription: {
        isPro: false,
        offerPending: true,
        offerDeclined: false,
        proUntil: null,
        trialEndsAt: null,
      },
      channels: [CHANNEL_SLUGS.SPIDI_CHAT],
      spidiOfferPending: true,
      spidiSubscribed: false,
    });

    const token = jwt.sign(signTokenPayload(user), JWT_SECRET, { expiresIn: JWT_EXPIRES });
    attachJwtCookie(res, token);

    res.status(201).json({
      user: user.toPublicJSON(),
      subscriptionOfferPending: true,
      spidiOfferPending: true,
    });
  })
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const username = normalizeUsername(req.body);
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (!username || !password) {
      throw new HttpError(400, "Никнейм и пароль обязательны");
    }

    const user = await User.findOne({ username }).select("+passwordHash");
    if (!user) {
      throw new HttpError(401, "Неверный логин или пароль");
    }
    if (user.isBannedNow()) {
      throw new HttpError(403, "Аккаунт заблокирован");
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      throw new HttpError(401, "Неверный логин или пароль");
    }

    let needSave = false;
    if (!isAllowedTheme(user.theme)) {
      user.theme = "dark";
      needSave = true;
    }
    if (!normalizeDevice(user.device)) {
      user.device = "desktop";
      needSave = true;
    }
    if (needSave) await user.save();

    const token = jwt.sign(signTokenPayload(user), JWT_SECRET, { expiresIn: JWT_EXPIRES });
    attachJwtCookie(res, token);

    res.json({
      user: user.toPublicJSON(),
      subscriptionOfferPending: Boolean(user.subscription?.offerPending && !user.subscription?.offerDeclined),
      spidiOfferPending: Boolean(user.spidiOfferPending),
    });
  })
);

router.post(
  "/logout",
  asyncHandler(async (req, res) => {
    clearJwtCookie(res);
    res.json({ ok: true });
  })
);

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ numericId: req.user.numericId });
    if (!user) {
      clearJwtCookie(res);
      throw new HttpError(401, "Пользователь не найден");
    }
    let needSave = false;
    if (!isAllowedTheme(user.theme)) {
      user.theme = "dark";
      needSave = true;
    }
    if (!normalizeDevice(user.device)) {
      user.device = "desktop";
      needSave = true;
    }
    if (needSave) await user.save();
    res.json({
      user: user.toPublicJSON(),
      subscriptionOfferPending: Boolean(user.subscription?.offerPending && !user.subscription?.offerDeclined),
      spidiOfferPending: Boolean(user.spidiOfferPending),
    });
  })
);

export default router;
