import { isProActive } from "./subscription.js";
import { HttpError } from "../middleware/httpError.js";

/**
 * Только темы из ТЗ (Beta 2.0):
 * Чёрная, Неоновая, Голубая, Лесная, Белая, Розовая.
 * PREMIUM — только розовая (pink), не жёлтая.
 */
export const THEMES = ["dark", "neon", "light", "forest", "white", "pink"];

/** Тёмные: чёрная, неоновая */
export const DARK_THEMES = new Set(["dark", "neon"]);

/** Светлые: голубая, лесная, белая, розовая */
export const LIGHT_THEMES = new Set(["light", "forest", "white", "pink"]);

/** Только Wintozo Pro — розовая тема */
export const PRO_ONLY_THEMES = new Set(["pink"]);

export function isAllowedTheme(id) {
  return typeof id === "string" && THEMES.includes(id);
}

export function isPremiumTheme(id) {
  return PRO_ONLY_THEMES.has(id);
}

export function canUserUseTheme(user, themeId) {
  if (!isAllowedTheme(themeId)) return false;
  if (!isPremiumTheme(themeId)) return true;
  return isProActive(user);
}

export function assertValidThemeForUser(user, themeId) {
  if (!isAllowedTheme(themeId)) {
    throw new HttpError(400, "Недопустимая тема");
  }
  if (!canUserUseTheme(user, themeId)) {
    throw new HttpError(403, "Розовая тема доступна только с Wintozo Pro");
  }
}

export const DEVICES = ["desktop", "mobile", "tablet"];

export function normalizeDevice(raw) {
  if (typeof raw !== "string") return "";
  const d = raw.trim().toLowerCase();
  if (d === "phone") return "mobile";
  if (DEVICES.includes(d)) return d;
  return "";
}

export function assertDeviceRequired(device) {
  const n = normalizeDevice(device);
  if (!n) {
    throw new HttpError(400, "Укажите устройство: desktop, mobile или tablet");
  }
  return n;
}
