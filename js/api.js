import { getConfig } from "./config.js";

const jsonHeaders = {
  "Content-Type": "application/json",
  Accept: "application/json",
};

function withCreds(init = {}) {
  return {
    credentials: "include",
    ...init,
    headers: { ...jsonHeaders, ...(init.headers || {}) },
  };
}

async function parseBody(res) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
}

function messageFrom(data, res) {
  if (data?.message) return String(data.message);
  if (data?.error) return String(data.error);
  return res.statusText || `HTTP ${res.status}`;
}

/** Автологин по httpOnly cookie */
export async function authMe() {
  const { apiBase } = getConfig();
  const res = await fetch(`${apiBase}/auth/me`, withCreds({ method: "GET" }));
  const data = await parseBody(res);
  if (!res.ok) return null;
  return data;
}

export async function loginRequest(username, password) {
  const { apiBase } = getConfig();
  const res = await fetch(`${apiBase}/auth/login`, {
    ...withCreds({ method: "POST" }),
    body: JSON.stringify({ username, password, nickname: username }),
  });
  const data = await parseBody(res);
  if (!res.ok) throw new Error(messageFrom(data, res));
  return data;
}

export async function registerRequest(username, password, extra = {}) {
  const { apiBase } = getConfig();
  const res = await fetch(`${apiBase}/auth/register`, {
    ...withCreds({ method: "POST" }),
    body: JSON.stringify({
      username,
      password,
      nickname: username,
      ...extra,
    }),
  });
  const data = await parseBody(res);
  if (!res.ok) throw new Error(messageFrom(data, res));
  return data;
}

export async function patchProfile(body) {
  const { apiBase } = getConfig();
  const res = await fetch(`${apiBase}/users/me`, {
    ...withCreds({ method: "PATCH" }),
    body: JSON.stringify(body),
  });
  const data = await parseBody(res);
  if (!res.ok) throw new Error(messageFrom(data, res));
  return data;
}

export async function subscriptionAccept() {
  const { apiBase } = getConfig();
  const res = await fetch(`${apiBase}/subscription/accept`, withCreds({ method: "POST" }));
  const data = await parseBody(res);
  if (!res.ok) throw new Error(messageFrom(data, res));
  return data;
}

export async function subscriptionDecline() {
  const { apiBase } = getConfig();
  const res = await fetch(`${apiBase}/subscription/decline`, withCreds({ method: "POST" }));
  const data = await parseBody(res);
  if (!res.ok) throw new Error(messageFrom(data, res));
  return data;
}

export async function logoutRequest() {
  const { apiBase } = getConfig();
  await fetch(`${apiBase}/auth/logout`, withCreds({ method: "POST" }));
}

export async function spidiOfferAccept() {
  const { apiBase } = getConfig();
  const res = await fetch(`${apiBase}/spidi/offer/accept`, withCreds({ method: "POST" }));
  const data = await parseBody(res);
  if (!res.ok) throw new Error(messageFrom(data, res));
  return data;
}

export async function spidiOfferSkip() {
  const { apiBase } = getConfig();
  const res = await fetch(`${apiBase}/spidi/offer/skip`, withCreds({ method: "POST" }));
  const data = await parseBody(res);
  if (!res.ok) throw new Error(messageFrom(data, res));
  return data;
}

export async function patchGoldNickname(enabled) {
  return patchProfile({ goldNicknameEnabled: Boolean(enabled) });
}
