import mongoose from "mongoose";
import { subscriptionTier } from "../services/subscription.js";
import { resolveGoldNickname } from "../services/goldNickname.js";
import { buildUiProfile } from "../services/userSync.js";

const subscriptionSchema = new mongoose.Schema(
  {
    isPro: { type: Boolean, default: false },
    proUntil: { type: Date, default: null },
    offerPending: { type: Boolean, default: true },
    offerDeclined: { type: Boolean, default: false },
    trialEndsAt: { type: Date, default: null },
  },
  { _id: false }
);

const battleSchema = new mongoose.Schema(
  {
    periodStart: { type: Date, default: Date.now },
    weekScore: { type: Number, default: 0 },
    periodBadge: { type: Boolean, default: false },
    lastAwardPeriodId: { type: String, default: "" },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    numericId: { type: Number, required: true, unique: true, index: true },
    username: { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true, select: false },
    emoji: { type: String, default: "🙂" },
    theme: { type: String, required: true, default: "dark" },
    device: { type: String, default: "desktop" },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    battleScore: { type: Number, default: 0 },
    battle: { type: battleSchema, default: () => ({}) },
    goldNicknameEnabled: { type: Boolean, default: false },
    subscription: { type: subscriptionSchema, default: () => ({}) },
    banned: { type: Boolean, default: false },
    bannedUntil: { type: Date, default: null },
    banPermanent: { type: Boolean, default: false },
    lastActive: { type: Date, default: Date.now },
    channels: { type: [String], default: [] },
    spidiOfferPending: { type: Boolean, default: true },
    spidiSubscribed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

userSchema.methods.isBannedNow = function isBannedNow() {
  if (this.banPermanent || this.banned) return true;
  if (this.bannedUntil && this.bannedUntil > new Date()) return true;
  return false;
};

userSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this.numericId,
    username: this.username,
    emoji: this.emoji,
    theme: this.theme,
    device: this.device,
    role: this.role,
    battleScore: this.battleScore,
    battleWeekScore: this.battle?.weekScore ?? 0,
    battleBadge: Boolean(this.battle?.periodBadge),
    subscription: subscriptionTier(this),
    subscriptionInfo: this.subscription,
    goldNickname: resolveGoldNickname(this),
    goldNicknameEnabled: Boolean(this.goldNicknameEnabled),
    ui: buildUiProfile(this),
    lastActive: this.lastActive,
    channels: this.channels,
    spidiOfferPending: this.spidiOfferPending,
    spidiSubscribed: this.spidiSubscribed,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model("User", userSchema);
