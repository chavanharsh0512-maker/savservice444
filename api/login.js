"use strict";

const {
  createSessionToken,
  isSameOrigin,
  isSecureRequest,
  isPasswordHash,
  readJsonBody,
  sendJson,
  sessionCookie,
  verifyPassword
} = require("../lib/auth.js");

module.exports = async function handler(request, response) {
  if (request.method !== "POST") {
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }
  if (!isSameOrigin(request)) {
    sendJson(response, 403, { error: "Request origin was rejected." });
    return;
  }
  if (!process.env.ADMIN_PASSWORD_HASH || !process.env.ADMIN_SESSION_SECRET) {
    sendJson(response, 503, { error: "Admin authentication is not configured." });
    return;
  }
  if (!isPasswordHash(process.env.ADMIN_PASSWORD_HASH)) {
    sendJson(response, 503, { error: "Admin password hash is invalid." });
    return;
  }

  try {
    const body = await readJsonBody(request);
    if (typeof body.password !== "string" || body.password.length > 1024) {
      sendJson(response, 400, { error: "Enter a valid password." });
      return;
    }
    if (!verifyPassword(body.password, process.env.ADMIN_PASSWORD_HASH)) {
      sendJson(response, 401, { error: "Incorrect password." });
      return;
    }

    const token = createSessionToken(process.env.ADMIN_SESSION_SECRET);
    response.setHeader("Set-Cookie", sessionCookie(token, isSecureRequest(request)));
    sendJson(response, 200, { authenticated: true });
  } catch (error) {
    console.error("Admin login failed:", error);
    sendJson(response, 400, { error: "Could not process sign-in request." });
  }
};
