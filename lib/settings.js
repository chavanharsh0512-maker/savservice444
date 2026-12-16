"use strict";

const DEFAULT_CONFIG = require("../config.js");

const SETTINGS_KEYS = ["whatsapp", "phone", "email", "address", "serviceAreas", "hours"];

function validateSettings(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const settings = {};
  for (const key of SETTINGS_KEYS) {
    if (typeof value[key] !== "string") return null;
    settings[key] = value[key].trim();
  }

  if (!/^\d{8,15}$/.test(settings.whatsapp) ||
      !/^\+?[\d\s()-]{6,20}$/.test(settings.phone) ||
      settings.email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.email) ||
      settings.address.length > 500 ||
      settings.serviceAreas.length > 200 ||
      settings.hours.length > 100) {
    return null;
  }
  return settings;
}

module.exports = { DEFAULT_CONFIG, validateSettings };
