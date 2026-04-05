import { Router } from "express";
import { User } from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../middleware/httpError.js";
import { CHANNEL_SLUGS } from "../services/channels.js";

const router = Router();

router.post(
  "/offer/accept",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ numericId: req.user.numericId });
    if (!user) {
      throw new HttpError(404, "Пользователь не найден");
    }
    user.spidiSubscribed = true;
    user.spidiOfferPending = false;
    const add = [CHANNEL_SLUGS.SPIDI, CHANNEL_SLUGS.SPIDI_CHAT];
    user.channels = [...new Set([...(user.channels || []), ...add])];
    await user.save();
    res.json({ user: user.toPublicJSON(), ok: true });
  })
);

router.post(
  "/offer/skip",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ numericId: req.user.numericId });
    if (!user) {
      throw new HttpError(404, "Пользователь не найден");
    }
    user.spidiOfferPending = false;
    await user.save();
    res.json({ user: user.toPublicJSON(), ok: true });
  })
);

export default router;
