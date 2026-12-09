const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const port = Number(process.env.PORT || 5500);
const root = __dirname;
const db = new DatabaseSync(path.join(root, "sav-service.db"));

db.exec(`
  CREATE TABLE IF NOT EXISTS enquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    service TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  )
`);

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

function sendJson(response, status, value) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(value));
}

function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", chunk => {
      body += chunk;
      if (body.length > 100000) {
        reject(new Error("Request body too large"));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch (error) {
        reject(error);
      }
    });
  });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);

  if (request.method === "POST" && url.pathname === "/api/enquiries") {
    try {
      const enquiry = await readJson(request);
      const name = String(enquiry.name || "").trim();
      const phone = String(enquiry.phone || "").trim();
      const service = String(enquiry.service || "").trim();
      const message = String(enquiry.message || "").trim();

      if (name.length < 2 || !/^[+\d][\d\s-]{6,17}$/.test(phone) || !service) {
        sendJson(response, 400, { error: "Invalid enquiry details." });
        return;
      }

      const insert = db.prepare(
        "INSERT INTO enquiries (name, phone, service, message, created_at) VALUES (?, ?, ?, ?, ?)"
      );
      const result = insert.run(name, phone, service, message, new Date().toISOString());
      sendJson(response, 201, { id: Number(result.lastInsertRowid), ok: true });
    } catch (error) {
      sendJson(response, 400, { error: "Could not save enquiry." });
    }
    return;
  }

  if (request.method === "GET" && url.pathname === "/api/enquiries") {
    const enquiries = db.prepare(
      "SELECT id, name, phone, service, message, created_at FROM enquiries ORDER BY id DESC"
    ).all();
    sendJson(response, 200, enquiries);
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }

  let pathname = decodeURIComponent(url.pathname);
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
