import { User } from "../models/User.js";

const GIVE_RE = /^\/give\s+w-pro\s+to\s+"([^"]+)"\s+for\s+(\d+)\s+days?\s*$/i;
const BAN_INFINITY_RE = /^\/ban\s+"([^"]+)"\s+infinity\s*$/i;
const CMD_HELP = /^\/cmd\s*$/i;

/**
 * Админ-команды в тексте сообщения.
 * @returns {Promise<{ ok: boolean, reply?: string, skipMessage?: boolean }>}
 */
export async function tryHandleAdminCommand(text, adminUser) {
  if (!text || adminUser.role !== "admin") {
    return { ok: false };
  }

  if (CMD_HELP.test(text)) {
    return {
      ok: true,
      skipMessage: true,
      reply:
        "Команды:\n/cmd — справка\n/give w-pro to \"username\" for N days\n/ban \"username\" infinity",
    };
  }

  const give = text.match(GIVE_RE);
  if (give) {
    const targetName = give[1].trim().toLowerCase();
    const days = parseInt(give[2], 10);
    if (!targetName || !Number.isFinite(days) || days <= 0) {
      return { ok: true, skipMessage: true, reply: "Неверные параметры /give" };
    }
    const target = await User.findOne({ username: targetName });
    if (!target) {
      return { ok: true, skipMessage: true, reply: "Пользователь не найден" };
    }
    let base = new Date();
    if (target.subscription?.proUntil && new Date(target.subscription.proUntil) > base) {
      base = new Date(target.subscription.proUntil);
    }
    base.setDate(base.getDate() + days);
    target.subscription = target.subscription || {};
    target.subscription.isPro = true;
    target.subscription.proUntil = base;
    await target.save();
    return {
      ok: true,
      skipMessage: true,
      reply: `W-Pro: @${target.username}, +${days} дн., до ${base.toISOString()}`,
    };
  }

  const banInf = text.match(BAN_INFINITY_RE);
  if (banInf) {
    const targetName = banInf[1].trim().toLowerCase();
    const target = await User.findOne({ username: targetName });
    if (!target) {
      return { ok: true, skipMessage: true, reply: "Пользователь не найден" };
    }
    if (target.numericId === 1) {
      return { ok: true, skipMessage: true, reply: "Нельзя забанить главного администратора" };
    }
    target.banned = true;
    target.banPermanent = true;
    target.bannedUntil = new Date("2099-12-31T23:59:59.000Z");
    await target.save();
    return { ok: true, skipMessage: true, reply: `Пользователь @${target.username} забанен навсегда` };
  }

  return { ok: false };
}
