"use strict";

const { getDatabase } = require("../lib/database.js");
const { getCookie, isValidSessionToken, readJsonBody, sendJson } = require("../lib/auth.js");

const SERVICES = new Set([
  "CCTV & Security",
  "Wi-Fi & Networking",
  "Computer Sales",
  "Computer Rental",
  "Repair & Support"
]);

function isAdmin(request) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  return Boolean(secret && isValidSessionToken(
    getCookie(request, "sav_admin_session"),
    secret
  ));
}

module.exports = async function handler(request, response) {
  if (request.method === "GET") {
    if (!isAdmin(request)) {
      sendJson(response, 401, { error: "Sign in required." });
      return;
    }
    try {
      const sql = getDatabase();
      const enquiries = await sql`
        SELECT id, name, phone, service, message, created_at
        FROM enquiries
        ORDER BY id DESC
      `;
      sendJson(response, 200, enquiries);
    } catch (error) {
      console.error("Could not load enquiries:", error);
      sendJson(response, 500, { error: "Could not load enquiries." });
    }
    return;
  }

  if (request.method !== "POST") {
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }

  let body;
  try {
    body = await readJsonBody(request);
  } catch (error) {
    sendJson(response, 400, { error: "Invalid enquiry details." });
    return;
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const service = typeof body.service === "string" ? body.service.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (name.length < 2 || name.length > 80 ||
      !/^[+\d][\d\s-]{6,17}$/.test(phone) ||
      !SERVICES.has(service) ||
      message.length > 600) {
    sendJson(response, 400, { error: "Invalid enquiry details." });
    return;
  }

  try {
    const sql = getDatabase();
    const rows = await sql`
      INSERT INTO enquiries (name, phone, service, message)
      VALUES (${name}, ${phone}, ${service}, ${message})
      RETURNING id
    `;
    sendJson(response, 201, { id: Number(rows[0].id), ok: true });
  } catch (error) {
    console.error("Could not save enquiry:", error);
    sendJson(response, 500, { error: "Could not save enquiry." });
  }
};
