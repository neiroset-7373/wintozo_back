import { Router } from "express";
import { User } from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/httpError.js";
import { assertValidThemeForUser, assertDeviceRequired } from "../services/themes.js";
import { isProActive } from "../services/subscription.js";

const router = Router();

router.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const users = await User.find({}).sort({ numericId: 1 });
    const list = users.map((u) => u.toPublicJSON());
    res.json({ users: list });
  })
);

router.patch(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ numericId: req.user.numericId });
    if (!user) {
      throw new HttpError(404, "Пользователь не найден");
    }

    const { emoji, theme, device, channels, goldNicknameEnabled } = req.body;

    if (emoji !== undefined) {
      if (typeof emoji !== "string" || !emoji.trim()) {
        throw new HttpError(400, "Некорректный emoji");
      }
      user.emoji = emoji.trim().slice(0, 8);
    }
    if (theme !== undefined) {
      if (typeof theme !== "string") {
        throw new HttpError(400, "Некорректная тема");
      }
      assertValidThemeForUser(user, theme.trim());
      user.theme = theme.trim();
    }
    if (device !== undefined) {
      user.device = assertDeviceRequired(device);
    }
    if (channels !== undefined && Array.isArray(channels)) {
      user.channels = channels.map((c) => String(c).slice(0, 64)).filter(Boolean);
    }
    if (goldNicknameEnabled !== undefined) {
      if (!isProActive(user) && user.role !== "admin") {
        throw new HttpError(403, "Золотой ник доступен с Wintozo Pro");
      }
      user.goldNicknameEnabled = Boolean(goldNicknameEnabled);
    }

    await user.save();
    res.json({ user: user.toPublicJSON() });
  })
);

export default router;
