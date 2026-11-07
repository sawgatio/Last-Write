import { prisma } from "../config/db.js";
import { orderQueue } from "../queues/order.queue.js";

export async function getSystemTelemetry(){

    const [product, user, totalOrders, queueCounts] = await Promise.all([
        prisma.product.findUnique({
        where:{
            id:"test-product-id",
        }
    }),

        prisma.user.findUnique({
        where:{
            id:2099
        }
    }),
        prisma.order.count({
        where:{
            productId:"test-product-id"
        }
    }),

        orderQueue.getJobCounts("waiting","active","completed","failed")

    ]);

    return {stock: product?.quantity ?? 0, walletBalance: user?.walletBalance ?? 0, ordersCreated:totalOrders, queue:queueCounts}
}

export async function resetSystemState(){
    await prisma.walletTransaction.deleteMany({
        where:{
            userId: 2099
        }
    });

    await prisma.order.deleteMany({
        where:{
            userId:2099
        }
    })
    await prisma.user.upsert({
        where:{
            id: 2099
        },
        update:{walletBalance:1000},
        create:{
            id:2099,
            email:"Testdev@gmail.com",
            firstName:"Test",
            lastName:"Dev",
            walletBalance:1000
        }
    })
    await prisma.product.upsert({
        where:{
            id:"test-product-id"
        },
        update:{
            quantity:5,
            price:100
        },
        create:{
            id:"test-product-id",
            name:"Test Product",
            quantity:10,
            price:100
        }
    });
    await Promise.all([
    orderQueue.clean(0, 1000, "completed"),
    orderQueue.clean(0, 1000, "failed"),
    ]);
    return {success: true}
}