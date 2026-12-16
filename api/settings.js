"use strict";

const { getDatabase } = require("../lib/database.js");
const { getCookie, isSameOrigin, isValidSessionToken, readJsonBody, sendJson } = require("../lib/auth.js");
const { DEFAULT_CONFIG, validateSettings } = require("../lib/settings.js");

function isAdmin(request) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  return Boolean(secret && isValidSessionToken(
    getCookie(request, "sav_admin_session"),
    secret
  ));
}

module.exports = async function handler(request, response) {
  if (request.method === "GET") {
    try {
      const sql = getDatabase();
      const rows = await sql`SELECT config FROM website_settings WHERE id = 1`;
      sendJson(response, 200, rows.length ? rows[0].config : DEFAULT_CONFIG);
    } catch (error) {
      console.error("Could not load website settings:", error);
      sendJson(response, 500, { error: "Could not load website settings." });
    }
    return;
  }

  if (request.method !== "POST") {
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }
  if (!isSameOrigin(request)) {
    sendJson(response, 403, { error: "Request origin was rejected." });
    return;
  }
  if (!isAdmin(request)) {
    sendJson(response, 401, { error: "Sign in required." });
    return;
  }

  let body;
  try {
    body = await readJsonBody(request);
  } catch (error) {
    sendJson(response, 400, { error: "Invalid website settings." });
    return;
  }
  const settings = validateSettings(body);
  if (!settings) {
    sendJson(response, 400, { error: "Invalid website settings." });
    return;
  }

  try {
    const sql = getDatabase();
    await sql`
      INSERT INTO website_settings (id, config, updated_at)
      VALUES (1, ${JSON.stringify(settings)}::jsonb, now())
      ON CONFLICT (id)
      DO UPDATE SET config = EXCLUDED.config, updated_at = now()
    `;
    sendJson(response, 200, { ok: true, settings });
  } catch (error) {
    console.error("Could not save website settings:", error);
    sendJson(response, 500, { error: "Could not save website settings." });
  }
};
