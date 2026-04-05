import { Router } from "express";
import { User } from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/httpError.js";

const router = Router();

/** Подписка W-Pro: trial 14 дней; «7 дней активности» — флаг окна (можно расширить логикой) */
const TRIAL_DAYS = 14;

router.post(
  "/accept",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ numericId: req.user.numericId });
    if (!user) {
      throw new HttpError(404, "Пользователь не найден");
    }
    const until = new Date();
    until.setDate(until.getDate() + TRIAL_DAYS);
    user.subscription = user.subscription || {};
    user.subscription.isPro = true;
    user.subscription.proUntil = until;
    user.subscription.offerPending = false;
    user.subscription.offerDeclined = false;
    user.subscription.trialEndsAt = until;
    await user.save();
    res.json({ user: user.toPublicJSON(), trialDays: TRIAL_DAYS });
  })
);

router.post(
  "/decline",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ numericId: req.user.numericId });
    if (!user) {
      throw new HttpError(404, "Пользователь не найден");
    }
    user.subscription = user.subscription || {};
    user.subscription.offerPending = false;
    user.subscription.offerDeclined = true;
    await user.save();
    res.json({ user: user.toPublicJSON() });
  })
);

export default router;
