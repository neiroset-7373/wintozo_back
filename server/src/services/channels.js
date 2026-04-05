/** Каналы: правила записи на сервере — клиенту не доверяем */

export const CHANNEL_SLUGS = {
  WINTOZO_OFFICIAL: "wintozo-official",
  SPIDI: "spidi",
  SPIDI_CHAT: "spidi-chat",
};

export const CHANNEL_LABELS = {
  [CHANNEL_SLUGS.WINTOZO_OFFICIAL]: "Wintozo Official",
  [CHANNEL_SLUGS.SPIDI]: "Spidi",
  [CHANNEL_SLUGS.SPIDI_CHAT]: "Spidi Chat",
};

export function listChannels() {
  return [
    { slug: CHANNEL_SLUGS.WINTOZO_OFFICIAL, name: CHANNEL_LABELS[CHANNEL_SLUGS.WINTOZO_OFFICIAL] },
    { slug: CHANNEL_SLUGS.SPIDI, name: CHANNEL_LABELS[CHANNEL_SLUGS.SPIDI] },
    { slug: CHANNEL_SLUGS.SPIDI_CHAT, name: CHANNEL_LABELS[CHANNEL_SLUGS.SPIDI_CHAT] },
  ];
}

/**
 * @param {import("../models/User.js").User} user — документ с username, role
 * @param {string} channelSlug
 */
export function canPostToChannel(user, channelSlug) {
  if (!user || user.isBannedNow?.()) return false;
  const u = String(user.username || "").toLowerCase();
  if (channelSlug === CHANNEL_SLUGS.WINTOZO_OFFICIAL) {
    return user.role === "admin";
  }
  if (channelSlug === CHANNEL_SLUGS.SPIDI) {
    return user.role === "admin" || u === "spidi_390";
  }
  if (channelSlug === CHANNEL_SLUGS.SPIDI_CHAT) {
    return true;
  }
  return false;
}

export function isKnownChannel(slug) {
  return Object.values(CHANNEL_SLUGS).includes(slug);
}
