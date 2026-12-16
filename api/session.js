"use strict";

const { getCookie, isValidSessionToken, sendJson } = require("../lib/auth.js");

module.exports = function handler(request, response) {
  if (request.method !== "GET") {
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }
  if (!process.env.ADMIN_SESSION_SECRET) {
    sendJson(response, 503, { error: "Admin authentication is not configured." });
    return;
  }
  const token = getCookie(request, "sav_admin_session");
  if (!isValidSessionToken(token, process.env.ADMIN_SESSION_SECRET)) {
    sendJson(response, 401, { error: "Sign in required." });
    return;
  }
  sendJson(response, 200, { authenticated: true });
};
