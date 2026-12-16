const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const DEFAULT_CONFIG = require("./config.js");
const { validateSettings } = require("./lib/settings.js");
const {
  clearedSessionCookie,
  createSessionToken,
  getCookie,
  isPasswordHash,
  isSameOrigin,
  isSecureRequest,
  isValidSessionToken,
  readJsonBody,
  sendJson,
  sessionCookie,
  verifyPassword
} = require("./lib/auth.js");

const port = Number(process.env.PORT || 5500);
const root = __dirname;
const db = new DatabaseSync(process.env.DB_PATH || path.join(root, "sav-service.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS enquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    service TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS website_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    config_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )
`);
db.prepare(
  "INSERT OR IGNORE INTO website_settings (id, config_json, updated_at) VALUES (1, ?, ?)"
).run(JSON.stringify(DEFAULT_CONFIG), new Date().toISOString());

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

function isAdmin(request) {
  const secret = process.env.ADMIN_SESSION_SECRET;
  return Boolean(secret && isValidSessionToken(
    getCookie(request, "sav_admin_session"),
    secret
  ));
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);

  if (request.method === "GET" && url.pathname === "/api/session") {
    if (!process.env.ADMIN_SESSION_SECRET) {
      sendJson(response, 503, { error: "Admin authentication is not configured." });
    } else if (!isAdmin(request)) {
      sendJson(response, 401, { error: "Sign in required." });
    } else {
      sendJson(response, 200, { authenticated: true });
    }
    return;
  }

  if (url.pathname === "/api/login") {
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
      response.setHeader("Set-Cookie", sessionCookie(
        createSessionToken(process.env.ADMIN_SESSION_SECRET),
        isSecureRequest(request)
      ));
      sendJson(response, 200, { authenticated: true });
    } catch (error) {
      sendJson(response, 400, { error: "Could not process sign-in request." });
    }
    return;
  }

  if (url.pathname === "/api/logout") {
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
    return;
  }

  if (url.pathname === "/api/settings") {
    if (request.method === "GET") {
      const row = db.prepare("SELECT config_json FROM website_settings WHERE id = 1").get();
      sendJson(response, 200, row ? JSON.parse(row.config_json) : DEFAULT_CONFIG);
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
    try {
      const settings = validateSettings(await readJsonBody(request));
      if (!settings) {
        sendJson(response, 400, { error: "Invalid website settings." });
        return;
      }
      db.prepare(
        "UPDATE website_settings SET config_json = ?, updated_at = ? WHERE id = 1"
      ).run(JSON.stringify(settings), new Date().toISOString());
      sendJson(response, 200, { ok: true, settings });
    } catch (error) {
      console.error("Could not save website settings:", error);
      sendJson(response, 500, { error: "Could not save website settings." });
    }
    return;
  }

  if (request.method === "POST" && url.pathname === "/api/enquiries") {
    let enquiry;
    try {
      enquiry = await readJsonBody(request);
    } catch (error) {
      sendJson(response, 400, { error: "Invalid enquiry details." });
      return;
    }
    const name = typeof enquiry.name === "string" ? enquiry.name.trim() : "";
    const phone = typeof enquiry.phone === "string" ? enquiry.phone.trim() : "";
    const service = typeof enquiry.service === "string" ? enquiry.service.trim() : "";
    const message = typeof enquiry.message === "string" ? enquiry.message.trim() : "";

    if (name.length < 2 || name.length > 80 ||
        !/^[+\d][\d\s-]{6,17}$/.test(phone) ||
        !["CCTV & Security", "Wi-Fi & Networking", "Computer Sales", "Computer Rental", "Repair & Support"].includes(service) ||
        message.length > 600) {
      sendJson(response, 400, { error: "Invalid enquiry details." });
      return;
    }

    try {
      const insert = db.prepare(
        "INSERT INTO enquiries (name, phone, service, message, created_at) VALUES (?, ?, ?, ?, ?)"
      );
      const result = insert.run(name, phone, service, message, new Date().toISOString());
      sendJson(response, 201, { id: Number(result.lastInsertRowid), ok: true });
    } catch (error) {
      console.error("Could not save enquiry:", error);
      sendJson(response, 500, { error: "Could not save enquiry." });
    }
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/enquiries") {
    if (!isAdmin(request)) {
      sendJson(response, 401, { error: "Sign in required." });
      return;
    }
    const enquiries = db.prepare(
      "SELECT id, name, phone, service, message, created_at FROM enquiries ORDER BY id DESC"
    ).all();
    sendJson(response, 200, enquiries);
    return;
  }

  if (url.pathname.startsWith("/api/")) {
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch (error) {
    sendJson(response, 400, { error: "Invalid URL." });
    return;
  }
  if (pathname === "/") pathname = "/index.html";
  const filePath = path.resolve(root, `.${pathname}`);
  if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
    sendJson(response, 403, { error: "Forbidden." });
    return;
  }

  fs.stat(filePath, (error, stats) => {
    if (error || !stats.isFile()) {
      fs.readFile(path.join(root, "404.html"), (notFoundError, notFoundData) => {
        response.writeHead(notFoundError ? 404 : 404, {
          "Content-Type": "text/html; charset=utf-8"
        });
        response.end(notFoundError ? "Not found" : notFoundData);
      });
      return;
    }

    response.writeHead(200, {
      "Content-Type": mimeTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream"
    });
    if (request.method === "HEAD") {
      response.end();
      return;
    }
    fs.createReadStream(filePath).pipe(response);
  });
});

server.listen(port, "127.0.0.1", () => {
  console.log(`SAV Service running at http://127.0.0.1:${port}`);
});
