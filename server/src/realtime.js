/** Простая шина для WS без глобальных singleton в index */

let broadcast = (_data) => {};

export function setRealtimeBroadcast(fn) {
  broadcast = typeof fn === "function" ? fn : () => {};
}

export function emitRealtime(data) {
  try {
    broadcast(data);
  } catch (e) {
    console.error("[realtime] broadcast error:", e.message);
  }
}
