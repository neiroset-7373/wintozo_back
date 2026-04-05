import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/httpError.js";
import { listChannels } from "../services/channels.js";

const router = Router();

router.get(
  "/",
  requireAuth,
  asyncHandler(async (_req, res) => {
    res.json({ channels: listChannels() });
  })
);

export default router;
