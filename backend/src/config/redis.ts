import Redis from 'ioredis';
import { logger } from './logger';
import { env } from './env';

// Redis client singleton
let redisClient: Redis | null = null;

export const createRedisClient = (): Redis => {
  const client = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: 3,
    retryStrategy: (times: number) => {
      if (times > 10) {
        logger.error('Redis: Max reconnection attempts reached');
        return null;
      }
      const delay = Math.min(times * 100, 3000);
      logger.warn(`Redis: Reconnecting in ${delay}ms (attempt ${times})`);
      return delay;
    },
    lazyConnect: true,
  });

  client.on('connect', () => {
    logger.info('Redis: Connected');
  });

  client.on('ready', () => {
    logger.info('Redis: Ready');
  });

  client.on('error', (error) => {
    logger.error({ error }, 'Redis: Error');
  });

  client.on('close', () => {
    logger.warn('Redis: Connection closed');
  });

  client.on('reconnecting', () => {
    logger.info('Redis: Reconnecting...');
  });

  return client;
};

export const getRedisClient = (): Redis => {
  if (!redisClient) {
    redisClient = createRedisClient();
  }
  return redisClient;
};

export const connectRedis = async (): Promise<void> => {
  try {
    const client = getRedisClient();
    await client.connect();
    logger.info('Connected to Redis');
  } catch (error) {
    logger.error({ error }, 'Failed to connect to Redis');
    throw error;
  }
};

export const disconnectRedis = async (): Promise<void> => {
  try {
    if (redisClient) {
      await redisClient.quit();
      redisClient = null;
      logger.info('Disconnected from Redis');
    }
  } catch (error) {
    logger.error({ error }, 'Failed to disconnect from Redis');
    throw error;
  }
};

// Cache helper functions
export const cacheGet = async <T>(key: string): Promise<T | null> => {
  const client = getRedisClient();
  const data = await client.get(key);
  return data ? JSON.parse(data) : null;
};

export const cacheSet = async <T>(
  key: string,
  value: T,
  ttlSeconds: number = 3600
): Promise<void> => {
  const client = getRedisClient();
  await client.setex(key, ttlSeconds, JSON.stringify(value));
};

export const cacheDelete = async (key: string): Promise<void> => {
  const client = getRedisClient();
  await client.del(key);
};

export const cacheDeletePattern = async (pattern: string): Promise<void> => {
  const client = getRedisClient();
  const keys = await client.keys(pattern);
  if (keys.length > 0) {
    await client.del(...keys);
  }
};

export default { getRedisClient, connectRedis, disconnectRedis, cacheGet, cacheSet, cacheDelete };
