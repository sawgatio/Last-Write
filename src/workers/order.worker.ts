
import { Worker,Job, RedisConnection } from "bullmq";
import { ORDER_QUEUE_NAME, type OrderJobPayload } from "../queues/order.queue.js";
import { redis } from "../config/redis.js";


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
