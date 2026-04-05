import bcrypt from "bcrypt";
import { User } from "./models/User.js";
import { Counter } from "./models/Counter.js";
import { CHANNEL_SLUGS } from "./services/channels.js";

const ADMIN_PASSWORD = "2015Nikita2015";

async function maxNumericId() {
  const u = await User.findOne().sort({ numericId: -1 }).lean();
  return u?.numericId ?? 0;
}

async function syncCounter() {
  const m = await maxNumericId();
  await Counter.findByIdAndUpdate("user", { seq: m }, { upsert: true });
}

export async function runSeed() {
  let admin = await User.findOne({ numericId: 1 });
  if (!admin) {
    const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
    admin = await User.create({
      numericId: 1,
      username: "admin",
      passwordHash,
      emoji: "👑",
      theme: "neon",
      device: "desktop",
      role: "admin",
      battleScore: 0,
      battle: { periodStart: new Date(), weekScore: 0, periodBadge: false, lastAwardPeriodId: "" },
      goldNicknameEnabled: true,
      subscription: {
        isPro: true,
        offerPending: false,
        offerDeclined: false,
        proUntil: new Date("2099-01-01T00:00:00.000Z"),
        trialEndsAt: null,
      },
      channels: Object.values(CHANNEL_SLUGS),
      spidiOfferPending: false,
      spidiSubscribed: true,
    });
    console.log("[seed] Администратор: username=admin, id=1 (@Admin), пароль из ТЗ");
  }

  await syncCounter();
}
