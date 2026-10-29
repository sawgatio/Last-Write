import type { Request, Response, NextFunction } from 'express';
import { redis } from '../config/redis.js';

export async function idempotencyMiddleware(req: Request, res: Response, next: NextFunction) {
  const idempotencyKey = req.headers['idempotency-key'];

  // If client doesn't send the header, proceed without idempotency guarantee
  if (!idempotencyKey || typeof idempotencyKey !== 'string') {
    return next();
  }

  const redisKey = `idempotency:${idempotencyKey.trim()}`;

  try {
    // 1. Atomic SET NX EX (Only sets if key does NOT exist)
    const acquired = await redis.set(redisKey, 'IN_PROGRESS', 'EX', 60, 'NX');

    if (!acquired) {
      // Key already exists in Redis! Inspect its state
      const existingData = await redis.get(redisKey);

      if (existingData === 'IN_PROGRESS') {
        return res.status(409).json({
          success: false,
          error: 'A request with this Idempotency-Key is already in progress',
        });
      }

      if (existingData) {
        // Return cached receipt from RAM; PostgreSQL is completely bypassed
        const cachedResponse = JSON.parse(existingData);
        res.setHeader('X-Cache-Lookup', 'HIT');
        return res.status(cachedResponse.statusCode).json(cachedResponse.body);
      }
    }

    // 2. Intercept res.json to capture the controller's outcome
    const originalJson = res.json.bind(res);

    res.json = (body: any): Response => {
      // Restore original method
      res.json = originalJson;

      // Asynchronously record outcome in Redis without blocking the response
      (async () => {
        try {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            // Save completed receipt for 24 hours (86400 seconds)
            await redis.set(
              redisKey,
              JSON.stringify({ statusCode: res.statusCode, body }),
              'EX',
              86400
            );
          } else {
            // If checkout failed (400, 500, insufficient balance, etc.), delete the lock
            // so the client can fix their input/funds and retry
            await redis.del(redisKey);
          }
        } catch (err) {
          console.error('Failed to update idempotency record in Redis:', err);
        }
      })();

      return originalJson(body);
    };

    next();
  } catch (error) {
    console.error('Idempotency middleware error:', error);
    next(error);
  }
}