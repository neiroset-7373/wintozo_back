import { getConfig } from "./config.js";
import {
  authMe,
  loginRequest,
  registerRequest,
  patchProfile,
  subscriptionAccept,
  subscriptionDecline,
  spidiOfferAccept,
  spidiOfferSkip,
  patchGoldNickname,
} from "./api.js";
import { createRealtimeConnection } from "./ws.js";

/** Как в ТЗ: Чёрная, Неоновая, Голубая, Лесная, Белая, Розовая — только розовая PREMIUM */
const THEMES = [
  { id: "dark", label: "Чёрная", set: "dark", premium: false },
  { id: "neon", label: "Неоновая", set: "dark", premium: false },
  { id: "light", label: "Голубая", set: "light", premium: false },
  { id: "forest", label: "Лесная", set: "light", premium: false },
  { id: "white", label: "Белая", set: "light", premium: false },
  { id: "pink", label: "Розовая · Pro", set: "light", premium: true },
];

const DEVICES = [
  { id: "mobile", icon: "📱", title: "Телефон", desc: "Мобильная версия" },
  { id: "tablet", icon: "📲", title: "Планшет", desc: "Средний экран" },
  { id: "desktop", icon: "🖥️", title: "Компьютер", desc: "Полный интерфейс" },
];

const EMOJIS = ["🙂", "😎", "🔥", "✨", "💜", "🌿", "🍌", "🚀", "🦊", "⭐", "💎", "🎮", "🌙", "🌈", "🎯"];

const state = {
  booting: true,
  step: "welcome",
  device: null,
  themeId: "dark",
  emoji: null,
  authPayload: null,
  subscriptionPending: false,
  apiError: "",
  hubError: "",
  wsLabel: "WS: отключено",
  wsOk: false,
  wsStarted: false,
};

const wsConn = createRealtimeConnection();

function isProUser() {
  return state.authPayload?.user?.subscription === "pro" || state.authPayload?.user?.role === "admin";
}

function canPickPremiumTheme() {
  return isProUser();
}

function applyTheme(id) {
  document.documentElement.setAttribute("data-theme", id);
}

function applyServerUi(ui) {
  if (!ui) return;
  if (ui.theme) {
    state.themeId = ui.theme;
    applyTheme(ui.theme);
  }
  if (ui.device) state.device = ui.device;
  if (state.authPayload?.user) {
    state.authPayload.user = { ...state.authPayload.user, ...ui, goldNickname: ui.goldNickname };
  }
}

function summarizeAuth(data) {
  if (data == null) return "—";
  if (typeof data !== "object") return String(data);
  if (data.user && typeof data.user === "object") {
    const u = data.user;
    const g = u.goldNickname ? " · золотой ник" : "";
    const b = u.battleWeekScore != null ? ` · битва: ${u.battleWeekScore}` : "";
    return `@${u.username || "?"} · id ${u.id ?? "—"} · ${u.subscription || "none"}${g}${b}`;
  }
  const keys = Object.keys(data);
  return keys.length ? keys.join(", ") : "{}";
}

function esc(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function root() {
  return document.getElementById("app");
}

function render() {
  applyTheme(state.themeId);
  const cfg = getConfig();
  const r = root();
  r.innerHTML = "";

  if (state.booting) {
    r.innerHTML = `
      <div class="screen">
        <div class="card" style="text-align:center">
          <div class="brand-row"><div class="logo-mark">W</div></div>
          <p class="subtitle">Проверка сессии на сервере…</p>
        </div>
      </div>`;
    return;
  }

  if (state.step === "welcome") {
    r.innerHTML = `
      <div class="screen welcome-screen">
        <div class="sparkles" aria-hidden="true"><span></span><span></span><span></span><span></span></div>
        <div class="logo-mark">W</div>
        <div class="welcome-title">WINTOZO</div>
        <p class="welcome-sub">Мессенджер нового поколения</p>
        <span class="badge-beta">Beta 2.0 — только версия</span>
        <div class="stack" style="max-width:320px;margin:36px auto 0">
          <button type="button" class="btn btn-primary" data-action="welcome-next">Продолжить</button>
        </div>
      </div>`;
    r.querySelector("[data-action='welcome-next']").onclick = () => {
      state.step = "device";
      render();
    };
    return;
  }

  if (state.step === "device") {
    r.innerHTML = `
      <div class="screen">
        <div class="card">
          <div class="brand-row"><div class="logo-mark">W</div></div>
          <h1>Шаг 2 · Устройство</h1>
          <p class="subtitle">Выберите устройство (сохраняется на сервере)</p>
          <div class="device-grid">
            ${DEVICES.map(
              (d) => `
              <button type="button" class="device-option" data-device="${esc(d.id)}">
                <span class="device-icon">${d.icon}</span>
                <div><strong>${esc(d.title)}</strong><small>${esc(d.desc)}</small></div>
              </button>`
            ).join("")}
          </div>
          <div class="back-link"><button type="button" data-action="back-welcome">← Назад</button></div>
        </div>
      </div>`;
    r.querySelectorAll("[data-device]").forEach((btn) => {
      btn.onclick = () => {
        state.device = btn.getAttribute("data-device");
        state.step = "theme";
        render();
      };
    });
    r.querySelector("[data-action='back-welcome']").onclick = () => {
      state.step = "welcome";
      render();
    };
    return;
  }

  if (state.step === "theme") {
    r.innerHTML = `
      <div class="screen">
        <div class="card">
          <div class="brand-row"><div class="logo-mark">W</div></div>
          <h1>Шаг 3 · Тема</h1>
          <p class="subtitle">Тёмные: чёрная, неоновая · Светлые: голубая, лесная, белая · Розовая — только Pro</p>
          <div class="theme-grid" role="list">
            ${THEMES.map((t) => {
              const locked = t.premium && !canPickPremiumTheme();
              return `
              <button type="button" role="listitem" class="theme-chip${state.themeId === t.id ? " selected" : ""}${locked ? " theme-locked" : ""}"
                data-theme-id="${esc(t.id)}" data-set="${esc(t.set)}" ${locked ? "disabled" : ""}>${esc(t.label)}</button>`;
            }).join("")}
          </div>
          <div class="stack" style="margin-top:22px">
            <button type="button" class="btn btn-primary" data-action="theme-next">Дальше</button>
          </div>
          <div class="back-link"><button type="button" data-action="back-device">← Устройство</button></div>
        </div>
      </div>`;
    r.querySelectorAll(".theme-chip:not([disabled])").forEach((btn) => {
      btn.onclick = () => {
        state.themeId = btn.getAttribute("data-theme-id");
        r.querySelectorAll(".theme-chip").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        applyTheme(state.themeId);
      };
    });
    r.querySelector("[data-action='theme-next']").onclick = () => {
      state.step = "reg_question";
      render();
    };
    r.querySelector("[data-action='back-device']").onclick = () => {
      state.step = "device";
      render();
    };
    return;
  }

  if (state.step === "reg_question") {
    r.innerHTML = `
      <div class="screen">
        <div class="card">
          <div class="brand-row"><div class="logo-mark">W</div></div>
          <h1>Шаг 4 · Регистрация или вход</h1>
          <p class="subtitle">Вы зарегистрированы?</p>
          <div class="stack">
            <button type="button" class="btn btn-primary" data-action="yes">Да, войти</button>
            <button type="button" class="btn btn-ghost" data-action="no">Нет, регистрация</button>
          </div>
          <div class="back-link"><button type="button" data-action="back-theme">← Тема</button></div>
        </div>
      </div>`;
    r.querySelector("[data-action='yes']").onclick = () => {
      state.step = "login";
      state.apiError = "";
      render();
    };
    r.querySelector("[data-action='no']").onclick = () => {
      state.step = "register";
      state.apiError = "";
      render();
    };
    r.querySelector("[data-action='back-theme']").onclick = () => {
      state.step = "theme";
      render();
    };
    return;
  }

  if (state.step === "login") {
    r.innerHTML = authFormHtml({
      title: "Вход",
      subtitle: "JWT в httpOnly cookie — подделать Pro с клиента нельзя",
      action: "login-submit",
      primary: "Войти",
    });
    bindAuthForm("login-submit", async (nickname, password) => {
      state.apiError = "";
      const data = await loginRequest(nickname, password);
      state.authPayload = data;
      state.subscriptionPending = Boolean(data.subscriptionOfferPending);
      state.step = "emoji";
      render();
    }, "theme");
    return;
  }

  if (state.step === "register") {
    r.innerHTML = authFormHtml({
      title: "Регистрация",
      subtitle: "Тема и устройство уже выбраны — уйдут на сервер",
      action: "register-submit",
      primary: "Зарегистрироваться",
    });
    bindAuthForm("register-submit", async (nickname, password) => {
      state.apiError = "";
      const data = await registerRequest(nickname, password, {
        device: state.device || "",
        theme: state.themeId,
        emoji: "🙂",
      });
      state.authPayload = data;
      state.subscriptionPending = Boolean(data.subscriptionOfferPending);
      state.step = "emoji";
      render();
    }, "theme");
    return;
  }

  if (state.step === "emoji") {
    r.innerHTML = `
      <div class="screen">
        <div class="card">
          <div class="brand-row"><div class="logo-mark">W</div></div>
          <h1>Шаг 5 · Смайлик</h1>
          <p class="subtitle">Аватар в базе</p>
          <div class="emoji-grid">
            ${EMOJIS.map(
              (e) => `
              <button type="button" class="emoji-btn${state.emoji === e ? " selected" : ""}" data-emoji="${esc(e)}">${e}</button>`
            ).join("")}
          </div>
          <div class="stack" style="margin-top:20px">
            <button type="button" class="btn btn-primary" data-action="emoji-done" ${state.emoji ? "" : "disabled"}>Дальше</button>
          </div>
        </div>
      </div>`;
    const doneBtn = r.querySelector("[data-action='emoji-done']");
    r.querySelectorAll(".emoji-btn").forEach((btn) => {
      btn.onclick = () => {
        state.emoji = btn.getAttribute("data-emoji");
        r.querySelectorAll(".emoji-btn").forEach((b) => b.classList.remove("selected"));
        btn.classList.add("selected");
        doneBtn.disabled = false;
      };
    });
    doneBtn.onclick = async () => {
      if (!state.emoji) return;
      state.hubError = "";
      doneBtn.disabled = true;
      try {
        const res = await patchProfile({
          emoji: state.emoji,
          theme: state.themeId,
          device: state.device || "",
        });
        state.authPayload = { ...state.authPayload, user: res.user };
        state.step = res.user?.spidiOfferPending ? "spidi_offer" : "hub";
        render();
      } catch (e) {
        state.hubError = e?.message || "Не удалось сохранить профиль";
        doneBtn.disabled = false;
        render();
      }
    };
    return;
  }

  if (state.step === "spidi_offer") {
    r.innerHTML = `
      <div class="screen">
        <div class="card">
          <div class="brand-row"><div class="logo-mark">W</div></div>
          <h1>Шаг 6 · Канал Spidi</h1>
          <p class="subtitle">Подписаться на канал Spidi? Можно отказаться — решение только на сервере.</p>
          ${state.hubError ? `<div class="error-banner">${esc(state.hubError)}</div>` : ""}
          <div class="stack">
            <button type="button" class="btn btn-primary" data-action="spidi-yes">Подписаться</button>
            <button type="button" class="btn btn-ghost" data-action="spidi-no">Не сейчас</button>
          </div>
        </div>
      </div>`;
    r.querySelector("[data-action='spidi-yes']").onclick = async () => {
      state.hubError = "";
      try {
        const d = await spidiOfferAccept();
        state.authPayload = { ...state.authPayload, user: d.user };
        state.step = "hub";
        render();
      } catch (e) {
        state.hubError = e?.message || "Ошибка";
        render();
      }
    };
    r.querySelector("[data-action='spidi-no']").onclick = async () => {
      state.hubError = "";
      try {
        const d = await spidiOfferSkip();
        state.authPayload = { ...state.authPayload, user: d.user };
        state.step = "hub";
        render();
      } catch (e) {
        state.hubError = e?.message || "Ошибка";
        render();
      }
    };
    return;
  }

  if (state.step === "hub") {
    const u = state.authPayload?.user;
    const gold = u?.goldNickname;
    const nickClass = gold ? "hub-username gold-nick" : "hub-username";
    const subBlock =
      state.subscriptionPending && u?.role !== "admin"
        ? `
      <div class="stack stack-tight" style="margin-top:16px">
        <p class="subtitle" style="margin:0">Wintozo Pro — trial 14 дней (×2 в битве смайликов на сервере).</p>
        <button type="button" class="btn btn-primary" data-action="sub-accept">Подключить trial</button>
        <button type="button" class="btn btn-ghost" data-action="sub-decline">Не сейчас</button>
      </div>`
        : "";
    const goldToggle =
      isProUser() && u?.role !== "admin"
        ? `
      <label class="gold-toggle">
        <input type="checkbox" data-gold-toggle ${u?.goldNicknameEnabled ? "checked" : ""} />
        <span>Золотой ник (только отображение с сервера)</span>
      </label>`
        : "";
    const errHub = state.hubError
      ? `<div class="error-banner" role="alert">${esc(state.hubError)}</div>`
      : "";
    r.innerHTML = `
      <div class="screen">
        <div class="card">
          <div class="brand-row"><div class="logo-mark">W</div></div>
          <h1>Вы внутри</h1>
          <p class="${nickClass}">${esc(u?.username ? "@" + u.username : "—")}</p>
          <p class="subtitle">Синхронизация: тема, устройство, Pro, золотой ник — с сервера. WebSocket: wss://</p>
          ${errHub}
          <div class="hub-preview">
            <div class="big-emoji">${state.emoji || u?.emoji || "✨"}</div>
            <p>Устройство: <strong>${esc(state.device || u?.device || "—")}</strong></p>
            <p>Битва (7 дн.): <strong>${esc(String(u?.battleWeekScore ?? 0))}</strong> · Бейдж периода: ${u?.battleBadge ? "🏆" : "—"}</p>
          </div>
          ${goldToggle}
          ${subBlock}
          <div class="status-line">
            <span class="pill">REST: ${esc(cfg.apiBase)}</span>
            <span class="pill ${state.wsOk ? "ok" : "err"}">${esc(state.wsLabel)}</span>
          </div>
          <div class="stack stack-tight">
            <button type="button" class="btn btn-primary" data-action="ws-connect">${state.wsStarted ? "Переподключить WS" : "Подключить WebSocket"}</button>
            <button type="button" class="btn btn-ghost" data-action="ws-disconnect">Отключить</button>
          </div>
          <p class="subtitle" style="margin-top:18px;font-size:0.82rem">
            ${esc(summarizeAuth(state.authPayload))}
          </p>
        </div>
      </div>`;
    const gt = r.querySelector("[data-gold-toggle]");
    if (gt) {
      gt.onchange = async () => {
        try {
          const d = await patchGoldNickname(gt.checked);
          state.authPayload = { ...state.authPayload, user: d.user };
          render();
        } catch (e) {
          state.hubError = e?.message || "Ошибка";
          render();
        }
      };
    }
    r.querySelector("[data-action='ws-connect']").onclick = () => connectWsUi(true);
    r.querySelector("[data-action='ws-disconnect']").onclick = () => {
      wsConn.disconnect();
      state.wsLabel = "WS: отключено";
      state.wsOk = false;
      state.wsStarted = false;
      render();
    };
    const acc = r.querySelector("[data-action='sub-accept']");
    if (acc) {
      acc.onclick = async () => {
        state.hubError = "";
        try {
          const d = await subscriptionAccept();
          state.authPayload = { ...state.authPayload, user: d.user };
          state.subscriptionPending = false;
          render();
        } catch (e) {
          state.hubError = e?.message || "Ошибка";
          render();
        }
      };
    }
    const dec = r.querySelector("[data-action='sub-decline']");
    if (dec) {
      dec.onclick = async () => {
        state.hubError = "";
        try {
          const d = await subscriptionDecline();
          state.authPayload = { ...state.authPayload, user: d.user };
          state.subscriptionPending = false;
          render();
        } catch (e) {
          state.hubError = e?.message || "Ошибка";
          render();
        }
      };
    }
    if (!state.wsStarted) {
      state.wsStarted = true;
      state.wsLabel = "WS: соединение…";
      connectWsUi(false);
    }
    return;
  }
}

function authFormHtml({ title, subtitle, action, primary }) {
  const err = state.apiError
    ? `<div class="error-banner" role="alert">${esc(state.apiError)}</div>`
    : "";
  return `
    <div class="screen">
      <div class="card">
        <div class="brand-row"><div class="logo-mark">W</div></div>
        <h1>${esc(title)}</h1>
        <p class="subtitle">${esc(subtitle)}</p>
        ${err}
        <div class="stack stack-tight">
          <div class="field">
            <label class="label" for="nick">Никнейм</label>
            <input class="input" id="nick" name="nickname" autocomplete="username" placeholder="Никнейм" />
          </div>
          <div class="field">
            <label class="label" for="pass">Пароль</label>
            <input class="input" id="pass" name="password" type="password" autocomplete="current-password" placeholder="Пароль" />
          </div>
          <button type="button" class="btn btn-primary" data-action="${esc(action)}">${esc(primary)}</button>
        </div>
        <div class="back-link"><button type="button" data-action="back-q">← Назад</button></div>
      </div>
    </div>`;
}

function bindAuthForm(action, onSubmit, backStep) {
  const r = root();
  const submit = async () => {
    const nick = r.querySelector("#nick")?.value?.trim() ?? "";
    const pass = r.querySelector("#pass")?.value ?? "";
    if (!nick || !pass) {
      state.apiError = "Введите никнейм и пароль";
      render();
      return;
    }
    try {
      await onSubmit(nick, pass);
    } catch (e) {
      state.apiError = e?.message || "Ошибка";
      render();
    }
  };
  r.querySelector(`[data-action='${action}']`).onclick = submit;
  r.querySelector("#pass").onkeydown = (ev) => {
    if (ev.key === "Enter") submit();
  };
  r.querySelector("[data-action='back-q']").onclick = () => {
    state.step = backStep || "reg_question";
    state.apiError = "";
    render();
  };
}

function connectWsUi(manual) {
  if (manual) {
    state.wsLabel = "WS: подключение…";
    state.wsOk = false;
    render();
  }
  wsConn.setHandlers({
    onOpen: () => {
      state.wsLabel = "WS: подключено (wss)";
      state.wsOk = true;
      render();
    },
    onClose: () => {
      state.wsLabel = state.wsStarted ? "WS: переподключение…" : "WS: отключено";
      state.wsOk = false;
      render();
    },
    onError: () => {
      state.wsLabel = "WS: ошибка";
      state.wsOk = false;
      render();
    },
    onSync: (data) => {
      applyServerUi(data.ui || data);
    },
    onMessage: (data) => {
      if (data.event === "theme:update" && data.ui) {
        applyServerUi(data.ui);
        render();
      }
      if (data.event === "device:update" && data.ui) {
        applyServerUi(data.ui);
        render();
      }
      if (data.event === "message" && data.message) {
        /* клиент только отображение — здесь позже список чата */
      }
    },
  });
  wsConn.connect();
}

async function bootstrap() {
  try {
    const me = await authMe();
    if (me?.user) {
      state.themeId = me.user.theme || state.themeId;
      state.emoji = me.user.emoji || state.emoji;
      state.device = me.user.device || state.device;
      applyTheme(state.themeId);
      state.authPayload = me;
      state.subscriptionPending = Boolean(me.subscriptionOfferPending);
      const spidiPending = me.spidiOfferPending ?? me.user?.spidiOfferPending;
      state.step = spidiPending ? "spidi_offer" : "hub";
    }
  } catch (e) {
    console.warn("[wintozo] auth/me", e);
  } finally {
    state.booting = false;
    render();
  }
}

applyTheme(state.themeId);
bootstrap();
