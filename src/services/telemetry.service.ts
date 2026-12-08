import { prisma } from "../config/db.js";
import { orderQueue } from "../queues/order.queue.js";
import { getOrCreateUserArena } from "./arena.service.js";

export async function getSystemTelemetry(ownerId: number) {
  const [arena, totalOrders, walletAgg, queueCounts] = await Promise.all([
    getOrCreateUserArena(ownerId),
    prisma.order.count({
      where: { ownerId },
    }),
    prisma.user.aggregate({
      where: { ownerId, isVirtual: true },
      _sum: { walletBalance: true },
    }),
    orderQueue.getJobCounts("waiting", "active", "completed", "failed"),
  ]);

  return {
    stock: arena.stock,
    pricePaisa: arena.pricePaisa,
    virtualUsers: arena.virtualUsers,
    status: arena.status,
    walletBalance: walletAgg._sum.walletBalance ?? 0,
    ordersCreated: totalOrders,
    queue: queueCounts,
  };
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