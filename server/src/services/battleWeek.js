import { User } from "../models/User.js";
import { pointsForType } from "./battle.js";
import { isProActive } from "./subscription.js";

export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const AWARD_MIN_SCORE = 50;
const PRO_BONUS_DAYS = 3;

function periodIdFromStart(t) {
  return String(Math.floor(t / WEEK_MS));
}

/**
 * Сброс 7-дневного окна и бейджа периода.
 */
export function rolloverBattleIfNeeded(user) {
  const now = Date.now();
  const battle = user.battle || {};
  let start = battle.periodStart ? new Date(battle.periodStart).getTime() : now;
  if (now - start >= WEEK_MS) {
    battle.periodStart = new Date();
    battle.weekScore = 0;
    battle.periodBadge = false;
    user.battle = battle;
    return true;
  }
  if (!battle.periodStart) {
    battle.periodStart = new Date();
    battle.weekScore = battle.weekScore ?? 0;
    battle.periodBadge = battle.periodBadge ?? false;
    user.battle = battle;
  }
  return false;
}

async function maybeAward(user) {
  const battle = user.battle;
  const pid = periodIdFromStart(new Date(battle.periodStart).getTime());
  if (battle.lastAwardPeriodId === pid) return;
  if (battle.weekScore < AWARD_MIN_SCORE) return;

  battle.periodBadge = true;
  battle.lastAwardPeriodId = pid;

  const until = new Date();
  until.setDate(until.getDate() + PRO_BONUS_DAYS);
  user.subscription = user.subscription || {};
  if (!isProActive(user)) {
    user.subscription.isPro = true;
    user.subscription.proUntil = until;
  } else {
    const cur = new Date(user.subscription.proUntil);
    const base = cur > new Date() ? cur : new Date();
    base.setDate(base.getDate() + PRO_BONUS_DAYS);
    user.subscription.proUntil = base;
  }
}

/**
 * Начисление очков за сообщение/тип. Pro даёт ×2. Только сервер.
 */
export async function applyBattlePointsForMessage(fromNumericId, msgType) {
  const user = await User.findOne({ numericId: fromNumericId });
  if (!user || user.isBannedNow()) return null;

  rolloverBattleIfNeeded(user);

  let base = pointsForType(msgType);
  if (base <= 0) {
    await user.save();
    return user;
  }

  const mult = isProActive(user) ? 2 : 1;
  const add = base * mult;

  user.battle.weekScore = (user.battle.weekScore || 0) + add;
  user.battleScore = (user.battleScore || 0) + add;

  await maybeAward(user);
  await user.save();
  return user;
}
