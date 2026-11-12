import dns from "node:dns"
import { Redis } from 'ioredis';

dns.setDefaultResultOrder('ipv4first')

const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
const isTls = redisUrl.startsWith('rediss://');

export const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: null,
  lazyConnect: false,
  enableReadyCheck: false,
  family: 0,                  
  connectTimeout: 20000, 
  ...(isTls ? { tls: { rejectUnauthorized: false } } : {}),
});

redis.on('connect', () => {
  console.log('Connected to Redis engine successfully');
});

redis.on('error', (err) => {
  console.error('Redis connection error:', err);
});