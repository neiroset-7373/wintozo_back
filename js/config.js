/**
 * Без localStorage. Один хост на Render — origin подставится сам.
 * Иначе: window.__WINTOZO__ = { apiBase, wsUrl }
 */
export function getConfig() {
  const w = typeof window !== "undefined" ? window.__WINTOZO__ : undefined;
  const loc = typeof window !== "undefined" ? window.location : null;

  const isFile = loc?.protocol === "file:";
  const hasOrigin = Boolean(loc?.origin && loc.origin !== "null" && !isFile);

  const defaultApi = hasOrigin ? `${loc.origin}/api` : "http://127.0.0.1:3000/api";
  const apiBase = (w?.apiBase ?? defaultApi).replace(/\/$/, "");

  const host = hasOrigin && loc.host ? loc.host : "127.0.0.1:3000";
  const defaultWs =
    hasOrigin && loc.protocol === "https:" ? `wss://${host}/ws` : `ws://${host}/ws`;
  const wsUrl = w?.wsUrl ?? defaultWs;

  return { apiBase, wsUrl };
}
