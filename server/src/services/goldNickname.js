import { isProActive } from "./subscription.js";

/**
 * Золотой ник: только сервер. Админ всегда; Pro + включённая опция.
 * Клиент не может подделать — только PATCH с проверкой Pro.
 */
export function resolveGoldNickname(user) {
  if (!user) return false;
  if (user.role === "admin") return true;
  return Boolean(user.goldNicknameEnabled) && isProActive(user);
}
