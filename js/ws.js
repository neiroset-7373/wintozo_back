import { getConfig } from "./config.js";

/**
 * WSS + JWT (cookie). Авто-переподключение с backoff, heartbeat.
 */
export function createRealtimeConnection() {
  let ws = null;
  let handlers = {
    onOpen: () => {},
    onClose: () => {},
    onError: () => {},
    onMessage: () => {},
    onSync: () => {},
  };
  let reconnectTimer = null;
  let heartbeatTimer = null;
  let attempt = 0;
  let wantOpen = false;
  const maxDelayMs = 30000;

  function clearTimers() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  }

  function scheduleReconnect() {
    if (!wantOpen) return;
    const delay = Math.min(maxDelayMs, 1000 * 2 ** Math.min(attempt, 5));
    attempt += 1;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connectInternal();
    }, delay);
  }

  function startHeartbeat() {
    heartbeatTimer = setInterval(() => {
      if (ws?.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ type: "heartbeat" }));
        } catch {
          /* ignore */
        }
      }
    }, 25000);
  }

  function connectInternal() {
    const { wsUrl } = getConfig();
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    try {
      ws = new WebSocket(wsUrl);
    } catch (e) {
      handlers.onError(e);
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      attempt = 0;
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      startHeartbeat();
      handlers.onOpen();
    };

    ws.onclose = () => {
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      handlers.onClose();
      if (wantOpen) {
        scheduleReconnect();
      }
    };

    ws.onerror = () => {
      handlers.onError(new Error("WebSocket error"));
    };

    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        if (data.event === "sync" || data.event === "hello") {
          handlers.onSync(data);
        }
        handlers.onMessage(data);
      } catch {
        handlers.onMessage(ev.data);
      }
    };
  }

  return {
    setHandlers(h) {
      handlers = { ...handlers, ...h };
    },
    get readyState() {
      return ws?.readyState ?? WebSocket.CLOSED;
    },
    connect() {
      wantOpen = true;
      attempt = 0;
      connectInternal();
    },
    disconnect() {
      wantOpen = false;
      clearTimers();
      if (ws) {
        ws.close();
        ws = null;
      }
    },
    send(payload) {
      if (ws?.readyState === WebSocket.OPEN) {
        ws.send(typeof payload === "string" ? payload : JSON.stringify(payload));
      }
    },
  };
}
