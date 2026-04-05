/** Единая логика Pro — только сервер */

export function isProActive(user) {
  if (!user) return false;
  if (user.role === "admin") return true;
  const s = user.subscription;
  if (!s?.isPro) return false;
  if (!s.proUntil) return false;
  return new Date(s.proUntil) > new Date();
}

export function subscriptionTier(user) {
  return isProActive(user) ? "pro" : "none";
}
