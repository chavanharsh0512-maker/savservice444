"use strict";

const crypto = require("node:crypto");

const SESSION_COOKIE = "sav_admin_session";
const SESSION_LIFETIME_SECONDS = 8 * 60 * 60;

function createPasswordHash(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

function isPasswordHash(encodedHash) {
  return typeof encodedHash === "string" &&
    /^[a-f0-9]{32}:[a-f0-9]{128}$/i.test(encodedHash);
}

function verifyPassword(password, encodedHash) {
  if (typeof password !== "string" || !isPasswordHash(encodedHash)) return false;
  const parts = encodedHash.split(":");
  const expected = Buffer.from(parts[1], "hex");
  const actual = crypto.scryptSync(password, Buffer.from(parts[0], "hex"), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

function createSessionToken(secret, now = Date.now()) {
  const expiresAt = Math.floor(now / 1000) + SESSION_LIFETIME_SECONDS;
  const payload = String(expiresAt);
  const signature = crypto.createHmac("sha256", secret).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

function isValidSessionToken(token, secret, now = Date.now()) {
  if (typeof token !== "string" || typeof secret !== "string" || !secret) {
    return false;
  }

  const parts = token.split(".");
  if (parts.length !== 2 || !/^\d+$/.test(parts[0])) {
    return false;
  }

  const expiresAt = Number(parts[0]);
  const nowSeconds = Math.floor(now / 1000);
  if (!Number.isSafeInteger(expiresAt) ||
      expiresAt <= nowSeconds ||
      expiresAt > nowSeconds + SESSION_LIFETIME_SECONDS + 1) {
    return false;
  }

  const expected = crypto.createHmac("sha256", secret).update(parts[0]).digest();
  let actual;
  try {
    actual = Buffer.from(parts[1], "base64url");
  } catch {
    return false;
  }
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function getCookie(request, name) {
  const cookieHeader = request.headers.cookie || "";
  for (const pair of cookieHeader.split(";")) {
    const separator = pair.indexOf("=");
    if (separator < 0) continue;
    if (pair.slice(0, separator).trim() === name) {
      try {
        return decodeURIComponent(pair.slice(separator + 1).trim());
      } catch {
        return "";
      }
    }
  }
  return "";
}

function isSameOrigin(request) {
  const origin = request.headers.origin;
  const host = request.headers.host;
  if (!origin || !host) return false;

  try {
    const originUrl = new URL(origin);
    const forwardedProto = request.headers["x-forwarded-proto"];
    const protocol = ((Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto) || "")
      .split(",")[0].trim() ||
      (request.socket && request.socket.encrypted ? "https" : "http");
    return originUrl.host.toLowerCase() === host.toLowerCase() &&
      originUrl.protocol === `${protocol}:`;
  } catch {
    return false;
  }
}

function sessionCookie(token, secure) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_LIFETIME_SECONDS}${secure ? "; Secure" : ""}`;
}

function clearedSessionCookie(secure) {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure ? "; Secure" : ""}`;
}

function isSecureRequest(request) {
  const forwardedProto = request.headers["x-forwarded-proto"];
  return process.env.NODE_ENV === "production" ||
    (typeof forwardedProto === "string" && forwardedProto.split(",")[0].trim() === "https") ||
    Boolean(request.socket && request.socket.encrypted);
}

function sendJson(response, status, value) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(value));
}

async function readJsonBody(request) {
  if (request.body !== undefined) {
    const body = Buffer.isBuffer(request.body)
      ? JSON.parse(request.body.toString("utf8"))
      : typeof request.body === "string" ? JSON.parse(request.body) : request.body;
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        Buffer.byteLength(JSON.stringify(body)) > 16000) {
      throw new Error("Invalid request body.");
    }
    return body;
  }

  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (Buffer.byteLength(body) > 16000) {
      throw new Error("Request body too large.");
    }
  }
  const parsed = JSON.parse(body || "{}");
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Invalid request body.");
  }
  return parsed;
}

module.exports = {
  SESSION_COOKIE,
  SESSION_LIFETIME_SECONDS,
  createPasswordHash,
  isPasswordHash,
  verifyPassword,
  createSessionToken,
  isValidSessionToken,
  getCookie,
  isSameOrigin,
  sessionCookie,
  clearedSessionCookie,
  isSecureRequest,
  sendJson,
  readJsonBody
};
