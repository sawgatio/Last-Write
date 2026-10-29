import { Queue } from 'bullmq';
import { redis } from '../config/redis.js';

export const ORDER_QUEUE_NAME = 'order-processing-queue';

export interface OrderJobPayload {
  orderId: number;
  userId: number;
  productId: string;
  totalAmount: number;
}

// Queue producer instance that shares your existing Redis connection
export const orderQueue = new Queue<OrderJobPayload>(ORDER_QUEUE_NAME, {
  connection: redis,
  defaultJobOptions: {
    attempts: 3, // Retry up to 3 times on failure
    backoff: {
      type: 'exponential', // Wait 1s, then 2s, then 4s...
      delay: 1000,
    },
    removeOnComplete: 100, // Keep last 100 completed jobs in Redis
    removeOnFail: false,   // Retain failed jobs for Dead-Letter inspection
  },
});