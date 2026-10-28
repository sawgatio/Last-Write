import { prisma } from "../src/config/db.js";
import { processAtomicCheckout } from "../src/services/atomic-checkout.service.js";

async function runAtomicBenchmark(){

    const TEST_PRODUCT_ID = "test-product-id";
    const TEST_USER_ID = 2099;
    const INITIAL_STOCK = 5;
    const ITEM_PRICE = 100;
    const INITIAL_WALLET = 500;
    const CONCURRENT_REQUESTS = 10;
    const QUANTITY_PER_REQ = 1;

    console.log("Connecting to Neon PostgreSQL...");

    await prisma.$connect();

    console.log("Connected! Resetting test state...");

    
    await prisma.walletTransaction.deleteMany({
        where:{
            userId: TEST_USER_ID
        }
    });

    await prisma.order.deleteMany({
        where:{
            userId: TEST_USER_ID
        }
    });

    await prisma.user.upsert({
        where:{
            id: TEST_USER_ID
        },
        update:{
            walletBalance: INITIAL_WALLET
        },
        create:{
            id: TEST_USER_ID,
            email: "Testdev@gmail.com",
            firstName: "Test",
            lastName: "Dev",
            walletBalance: INITIAL_WALLET
        }
    });

    await prisma.product.upsert({
        where:{
            id: TEST_PRODUCT_ID
        },
        update:{
            quantity: INITIAL_STOCK,
            price: ITEM_PRICE
        },
        create:{
            id: TEST_PRODUCT_ID,
            name: "Test Product",
            price: ITEM_PRICE,
            quantity: INITIAL_STOCK
        }
    });

    console.log(`Initial Stock:  ${INITIAL_STOCK} units`);
    console.log(`Initial Wallet: ₹${INITIAL_WALLET}`);
    console.log(`Firing Burst:   ${CONCURRENT_REQUESTS} concurrent requests of ${QUANTITY_PER_REQ} unit each\n`);

    const startTime = performance.now();

    const results = await Promise.allSettled(
        Array.from({length: CONCURRENT_REQUESTS}).map((_, index) =>{
            return processAtomicCheckout({
                userId: TEST_USER_ID,
                productId: TEST_PRODUCT_ID,
                quantity: QUANTITY_PER_REQ
            })
        })
    );

    const elapsed = (performance.now() - startTime).toFixed(2);

    console.log(`Execution completed in ${elapsed}ms\n`);

    const finalProduct = await prisma.product.findUnique({ where: { id: TEST_PRODUCT_ID } });
    const finalUser = await prisma.user.findUnique({ where: { id: TEST_USER_ID } });
    const totalOrders = await prisma.order.count({ where: { productId: TEST_PRODUCT_ID } });
    const totalDebits = await prisma.walletTransaction.count({ where: { userId: TEST_USER_ID, type: "DEBIT" } });

    const fulfilledCount = results.filter((r) => r.status === "fulfilled").length;
    const rejectedCount = results.filter((r) => r.status === "rejected").length;

    const rejectedReasons = results
        .filter((r): r is PromiseRejectedResult => r.status === "rejected")
        .map((r) => r.reason?.message || r.reason);
    
    console.log({
        ordersCreated: totalOrders,
        finalStock: finalProduct?.quantity,
        finalWallet: finalUser?.walletBalance,
    });

    console.log({
        totalDebits: totalDebits,
        fulfilledRequests: fulfilledCount,
        rejectedRequests: rejectedCount
    });

    if ((finalProduct?.quantity ?? 0) < 0 || (finalUser?.walletBalance ?? 0) < 0 || totalOrders > INITIAL_STOCK) {
        console.error("CRITICAL INVARIANT VIOLATION: Overselling & Overdraft reproduced!");
        console.error(" The naive implementation failed under concurrency as expected.\n");
    } else {
        console.log(" No anomaly detected. Increase CONCURRENT_REQUESTS or add artificial I/O delay.\n");
    }

    await prisma.$disconnect();
}

runAtomicBenchmark().catch(async (e) => {
    console.error("Benchmark crashed:", e);
    await prisma.$disconnect();
    process.exit(1);
});
