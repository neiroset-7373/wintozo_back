import { subscriptionTier } from "./subscription.js";
import { resolveGoldNickname } from "./goldNickname.js";
import { isAllowedTheme } from "./themes.js";

/** UI-состояние с сервера для клиента (только отображение) */
export function buildUiProfile(user) {
  const theme = user?.theme && isAllowedTheme(user.theme) ? user.theme : "dark";
  return {
    theme,
    device: user.device || "",
    goldNickname: resolveGoldNickname(user),
    subscription: subscriptionTier(user),
    battleWeekScore: user.battle?.weekScore ?? 0,
    battleBadge: Boolean(user.battle?.periodBadge),
    version: "beta-2.0",
  };
}
