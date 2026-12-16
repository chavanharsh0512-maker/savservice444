"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

test("browser app module can be loaded by Node without DOM globals", () => {
  assert.equal(typeof global.window, "undefined");
  assert.equal(typeof global.document, "undefined");
  assert.doesNotThrow(() => require("../app.js"));
});
