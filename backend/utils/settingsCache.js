const RestaurantSettings = require('../models/RestaurantSettings');

const CACHE_TTL_MS = 15000;
let cachedSettings = null;
let cacheExpiresAt = 0;

async function getCachedSettings() {
  const now = Date.now();
  if (cachedSettings && now < cacheExpiresAt) {
    return cachedSettings;
  }
  let settings = await RestaurantSettings.findOne({ singletonKey: 'PRIMARY' }).lean();
  if (!settings) {
    settings = (await RestaurantSettings.create({ singletonKey: 'PRIMARY' })).toObject();
  }
  cachedSettings = settings;
  cacheExpiresAt = Date.now() + CACHE_TTL_MS;
  return settings;
}

function invalidateSettingsCache(nextSettings = null) {
  if (nextSettings) {
    cachedSettings = nextSettings.toObject ? nextSettings.toObject() : nextSettings;
    cacheExpiresAt = Date.now() + CACHE_TTL_MS;
  } else {
    cachedSettings = null;
    cacheExpiresAt = 0;
  }
}

module.exports = {
  getCachedSettings,
  invalidateSettingsCache,
};
