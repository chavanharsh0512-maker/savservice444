"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createPasswordHash,
  isPasswordHash,
  verifyPassword,
  createSessionToken,
  isValidSessionToken,
  isSameOrigin
} = require("../lib/auth.js");

test("admin password hash verifies only the original password", () => {
  const hash = createPasswordHash("a-unique-password-longer-than-16");
  assert.equal(isPasswordHash(hash), true);
  assert.equal(verifyPassword("a-unique-password-longer-than-16", hash), true);
  assert.equal(verifyPassword("another-password-longer-than-16", hash), false);
  assert.equal(isPasswordHash("not-a-hash"), false);
});

test("admin session token expires and rejects tampering", () => {
  const secret = "test-session-secret";
  const now = 1_800_000_000_000;
  const token = createSessionToken(secret, now);
  assert.equal(isValidSessionToken(token, secret, now), true);
  assert.equal(isValidSessionToken(`${token}x`, secret, now), false);
  assert.equal(isValidSessionToken(token, secret, now + 8 * 60 * 60 * 1000 + 1), false);
});

test("admin session APIs reject requests from other origins", () => {
  const request = {
    headers: {
      origin: "https://attacker.example",
      host: "sav-service.vercel.app",
      "x-forwarded-proto": "https"
    }
  };
  assert.equal(isSameOrigin(request), false);
  request.headers.origin = "https://sav-service.vercel.app";
  assert.equal(isSameOrigin(request), true);
});

test("Vercel enquiry and settings endpoints reject unauthenticated admin access", async () => {
  const enquiriesHandler = require("../api/enquiries.js");
  const settingsHandler = require("../api/settings.js");
  const savedSecret = process.env.ADMIN_SESSION_SECRET;
  delete process.env.ADMIN_SESSION_SECRET;

  function makeResponse() {
    return {
      statusCode: 0,
      headers: {},
      body: "",
      setHeader(name, value) { this.headers[name] = value; },
      writeHead(status, headers) { this.statusCode = status; Object.assign(this.headers, headers); },
      end(body) { this.body = body; }
    };
  }

  try {
    const enquiriesResponse = makeResponse();
    await enquiriesHandler({ method: "GET", headers: {} }, enquiriesResponse);
    assert.equal(enquiriesResponse.statusCode, 401);

    const settingsResponse = makeResponse();
    await settingsHandler({
      method: "POST",
      headers: {
        origin: "https://sav-service.vercel.app",
        host: "sav-service.vercel.app",
        "x-forwarded-proto": "https"
      },
      body: {}
    }, settingsResponse);
    assert.equal(settingsResponse.statusCode, 401);
  } finally {
    if (savedSecret === undefined) delete process.env.ADMIN_SESSION_SECRET;
    else process.env.ADMIN_SESSION_SECRET = savedSecret;
  }
});
