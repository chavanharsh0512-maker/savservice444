"use strict";

const { clearedSessionCookie, isSameOrigin, isSecureRequest, sendJson } = require("../lib/auth.js");

module.exports = function handler(request, response) {
  if (request.method !== "POST") {
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }
  if (!isSameOrigin(request)) {
    sendJson(response, 403, { error: "Request origin was rejected." });
    return;
  }
  response.setHeader("Set-Cookie", clearedSessionCookie(isSecureRequest(request)));
  sendJson(response, 200, { ok: true });
};
