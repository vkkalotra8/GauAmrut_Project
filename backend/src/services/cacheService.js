const { createClient } = require('redis');

const CACHE_PREFIX = process.env.REDIS_CACHE_PREFIX || 'gauamrut:v1';
const cacheEnabled = process.env.REDIS_CACHE_ENABLED !== 'false' && Boolean(process.env.REDIS_URL);
let client = null;
let connectionAttempted = false;

const ttlFor = (type) => {
  const defaults = { customers: 300, dashboard: 60 };
  const envName = type === 'customers' ? 'REDIS_CUSTOMER_TTL_SECONDS' : 'REDIS_DASHBOARD_TTL_SECONDS';
  const configured = Number.parseInt(process.env[envName], 10);
  return Number.isFinite(configured) && configured > 0 ? configured : defaults[type];
};

const initializeCache = async () => {
  if (!cacheEnabled || connectionAttempted) return false;
  connectionAttempted = true;
  client = createClient({
    url: process.env.REDIS_URL,
    socket: {
      connectTimeout: Number.parseInt(process.env.REDIS_CONNECT_TIMEOUT_MS, 10) || 1500,
      reconnectStrategy: (retries) => (retries >= 2 ? false : Math.min(retries * 100, 300))
    }
  });
  client.on('error', (error) => console.warn(`Redis cache unavailable: ${error.message}`));

  try {
    await client.connect();
    console.log('Redis cache connected.');
    return true;
  } catch (error) {
    console.warn(`Redis cache disabled for this process: ${error.message}`);
    if (client.isOpen) await client.disconnect().catch(() => {});
    return false;
  }
};

const isReady = () => Boolean(client && client.isReady);
const generationKey = (milkmanId, type) => `${CACHE_PREFIX}:generation:${type}:${milkmanId}`;

const getGeneration = async (milkmanId, type) => {
  if (!isReady()) return '0';
  try {
    return (await client.get(generationKey(milkmanId, type))) || '0';
  } catch (_error) {
    return '0';
  }
};

const readThrough = async ({ milkmanId, type, key, loader }) => {
  if (!isReady()) return loader();
  const generation = await getGeneration(milkmanId, type);
  const cacheKey = `${CACHE_PREFIX}:${type}:${milkmanId}:${generation}:${key}`;
  try {
    const cached = await client.get(cacheKey);
    if (cached !== null) return JSON.parse(cached);
  } catch (_error) {
    return loader();
  }

  const value = await loader();
  try {
    await client.set(cacheKey, JSON.stringify(value), { EX: ttlFor(type) });
  } catch (_error) {
    // Cache writes must never make API requests fail.
  }
  return value;
};

const invalidateMilkmanCache = async (milkmanId, types = ['customers', 'dashboard']) => {
  if (!isReady()) return;
  await Promise.all(types.map(async (type) => {
    try {
      await client.incr(generationKey(milkmanId, type));
    } catch (_error) {
      // TTL still bounds stale data if invalidation is temporarily unavailable.
    }
  }));
};

const closeCache = async () => {
  if (!client || !client.isOpen) return;
  await client.quit().catch(() => client.disconnect().catch(() => {}));
};

module.exports = { initializeCache, closeCache, readThrough, invalidateMilkmanCache, isCacheReady: isReady };
