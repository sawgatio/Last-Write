import { redis } from "../config/redis.js"
import { Queue } from "bullmq"

export const ORDER_QUEUE_NAME = "order-processing-queue";

export interface OrderJobPayload {
  orderId: number;
  userId: number;
  productId: string;
  totalAmount: number;
} 

export const orderQueue = new Queue<OrderJobPayload>(ORDER_QUEUE_NAME,{
  connection: redis,
  defaultJobOptions:{
    attempts:3,
    backoff:{
      type: "exponential",
      delay:1000,
    },
      removeOnComplete: 100, 
      removeOnFail: false, 
  },
})
