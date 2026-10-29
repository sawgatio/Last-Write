import { prisma } from "../src/config/db.js";
import { redis } from "../src/config/redis.js";

async function runIdempotencyBenchmark() {
  const TEST_PRODUCT_ID = "test-product-id";
  const TEST_USER_ID = 2099;
  const INITIAL_STOCK = 5;
  const ITEM_PRICE = 100;
  const INITIAL_WALLET = 500;
  const RETRY_ATTEMPTS = 5;
  const DEDICATED_KEY = `bench-retry-key-${Date.now()}`;

  console.log("\n========================================================");
  console.log("   IDEMPOTENCY RETRY BENCHMARK: REPLAYING SAME KEY");
  console.log("========================================================\n");

  // 1. Reset database state
  await prisma.walletTransaction.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.order.deleteMany({ where: { userId: TEST_USER_ID } });

  await prisma.user.upsert({
    where: { id: TEST_USER_ID },
    update: { walletBalance: INITIAL_WALLET },
    create: {
      id: TEST_USER_ID,
      email: "idempotent@lastwrite.dev",
      firstName: "Retry",
      lastName: "Tester",
      walletBalance: INITIAL_WALLET,
    },
  });

  await prisma.product.upsert({
    where: { id: TEST_PRODUCT_ID },
    update: { quantity: INITIAL_STOCK, price: ITEM_PRICE },
    create: {
      id: TEST_PRODUCT_ID,
      name: "Retry Test Product",
      price: ITEM_PRICE,
      quantity: INITIAL_STOCK,
    },
  });

  console.log(`Initial Stock:  ${INITIAL_STOCK} units`);
  console.log(`Initial Wallet: ₹${INITIAL_WALLET}`);
  console.log(`Replaying Key:  ${DEDICATED_KEY} across ${RETRY_ATTEMPTS} bursts\n`);

  // 2. Fire 5 serial requests sending the EXACT SAME Idempotency-Key
  const responses: any[] = [];
  for (let i = 0; i < RETRY_ATTEMPTS; i++) {
    const res = await fetch("http://localhost:3000/api/checkout/atomic", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": DEDICATED_KEY,
      },
      body: JSON.stringify({
        userId: TEST_USER_ID,
        productId: TEST_PRODUCT_ID,
        quantity: 1,
      }),
    });
    const body = await res.json();
    responses.push({
      status: res.status,
      cacheHeader: res.headers.get("x-cache-lookup"),
      body,
    });
  }

  // 3. Inspect final state in PostgreSQL
  const finalProduct = await prisma.product.findUnique({ where: { id: TEST_PRODUCT_ID } });
  const finalUser = await prisma.user.findUnique({ where: { id: TEST_USER_ID } });
  const totalOrders = await prisma.order.count({ where: { productId: TEST_PRODUCT_ID } });
  const totalDebits = await prisma.walletTransaction.count({ where: { userId: TEST_USER_ID, type: "DEBIT" } });

  console.log("Responses summary:");
  console.table(responses.map((r, i) => ({
    Attempt: i + 1,
    HTTPStatus: r.status,
    XCacheLookup: r.cacheHeader ?? "MISS",
    OrderId: r.body.orderId,
  })));

  console.log("\nPost-Mortem DB State:");
  console.log({
    ordersCreatedInDB: totalOrders,
    debitLedgerEntries: totalDebits,
    finalStock: finalProduct?.quantity,
    finalWallet: finalUser?.walletBalance,
  });

  if (totalOrders === 1 && totalDebits === 1 && finalProduct?.quantity === 4 && finalUser?.walletBalance === 400) {
    console.log("\n IDEMPOTENCY INVARIANT ENFORCED: Zero duplicate charges, exactly 1 order created.\n");
  } else {
    console.error("\n IDEMPOTENCY VIOLATION: Duplicate orders or debits recorded!\n");
  }

  await prisma.$disconnect();
  await redis.quit();
}

runIdempotencyBenchmark().catch(async (e) => {
  console.error("Benchmark failed:", e);
  await prisma.$disconnect();
  await redis.quit();
  process.exit(1);
});