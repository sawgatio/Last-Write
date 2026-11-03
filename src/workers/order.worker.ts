// import { Worker, Job } from 'bullmq';
// import { redis } from '../config/redis.js';
// import { ORDER_QUEUE_NAME, type OrderJobPayload } from '../queues/order.queue.js';

import { Worker,Job, RedisConnection } from "bullmq";
import { ORDER_QUEUE_NAME, type OrderJobPayload } from "../queues/order.queue.js";
import { redis } from "../config/redis.js";

// async function processOrderJob(job: Job<OrderJobPayload>) {
//   console.log(`[Worker] Processing Job ${job.id} for Order #${job.data.orderId}...`);

//   async function processOrderJob(job: Job<OrderJobPayload>) {
//   console.log(`[Worker] Attempt ${job.attemptsMade + 1}/3 for Order #${job.data.orderId}...`);

//   throw new Error("Downstream partner 503 Service Unavailable");
// }

//   // Simulate third-party webhook / invoice delivery
//   // Un-comment the line below if you want to simulate downstream failure and trigger retries:
//   // if (job.attemptsMade < 2) throw new Error("Downstream webhook server timeout 504");

//   console.log(`[Worker] Webhook dispatched successfully for Order #${job.data.orderId}`);
//   return { delivered: true, timestamp: new Date().toISOString() };
// }

// export const orderWorker = new Worker<OrderJobPayload>(
//   ORDER_QUEUE_NAME,
//   processOrderJob,
//   {
//     connection: redis,
//     concurrency: 5, // Process up to 5 jobs simultaneously
//   }
// );

// // Worker Lifecycle Events
// orderWorker.on('completed', (job: Job) => {
//   console.log(`[Worker] Job ${job.id} (Order #${job.data.orderId}) COMPLETED.`);
// });

// orderWorker.on('failed', (job: Job | undefined, err: Error) => {
//   if (!job) return;
//   console.error(
//     `[Worker] Job ${job.id} FAILED (Attempt ${job.attemptsMade}/${job.opts.attempts}). Reason: ${err.message}`
//   );

//   if (job.attemptsMade >= (job.opts.attempts ?? 3)) {
//     console.error(
//       `[Worker] DLQ ALERT: Job ${job.id} (Order #${job.data.orderId}) permanently failed and moved to Dead-Letter state.`
//     );
//   }
// });


async function processOrderJob(job: Job<OrderJobPayload>){
  console.log(`[Worker] Processing Job ${job.id} for Order #${job.data.orderId}...`);
  console.log(`[Worker] Webhook dispatched successfully for Order #${job.data.orderId}`);
  return { delivered: true};
}

export const orderWorker = new Worker<OrderJobPayload>(
  ORDER_QUEUE_NAME,
  processOrderJob,
  {
    connection: redis,
    concurrency: 5
  }
)

orderWorker.on('completed',(job)=>{
  console.log(`[Worker] Job ${job.id} (Order #${job.data.orderId} COMPLETED)`)

})

orderWorker.on('failed',(job,err)=>{
  if(!job) return;
  console.error(`[Worker] Job ${job.id} Failed (Attempt ${job.attemptsMade}/${job.opts.attempts}). Reason: ${err.message}`);

  if(job.attemptsMade >= (job.opts.attempts ?? 3)){
    console.error(`[Worker] DLQ ALERT: Job ${job.id} (Order #${job.data.orderId}) permanently failed and moved to Dead-Letter State`)
  }
})
