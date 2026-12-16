"use strict";

const readline = require("node:readline");
const { createPasswordHash } = require("../lib/auth.js");

const prompt = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

prompt.question("New admin password (minimum 16 characters): ", (password) => {
  prompt.close();
  if (password.length < 16) {
    console.error("Use a unique password with at least 16 characters.");
    process.exitCode = 1;
    return;
  }
  console.log(createPasswordHash(password));
});
