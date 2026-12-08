import { prisma } from "../config/db.js";
import { orderQueue } from '../queues/order.queue.js';
import { getOrCreateUserArena } from "./arena.service.js";

export interface AtomicCheckoutInput {
  ownerId: number;
  quantity: number;
  productId?: string;
}

export async function processAtomicCheckout(input: AtomicCheckoutInput) {
  if (input.quantity <= 0 || !Number.isInteger(input.quantity)) {
    throw new Error("Quantity must be greater than zero");
  }

  await getOrCreateUserArena(input.ownerId);

  const result = await prisma.$transaction(
    async (tx) => {
      // 1. Lock & check Product inventory
      const arenas = await tx.$queryRaw<Array<{ id: number; stock: number; pricePaisa: number }>>`
  SELECT id, stock, "pricePaisa" FROM "Arena" WHERE "ownerId" = ${input.ownerId} FOR UPDATE
`;

      const arena = arenas[0];
      if (!arena || arena.stock < input.quantity) {
        throw new Error("Insufficient stock (Sold Out)");
      }

      const totalAmount = arena.pricePaisa * input.quantity;

      // 2. Atomic conditional wallet deduction (locks & updates User in a single round-trip)
      const updatedUsers = await tx.$queryRaw<Array<{ id: number; walletBalance: number }>>`
  UPDATE "User"
  SET "walletBalance" = "walletBalance" - ${totalAmount}
  WHERE id = (
    SELECT id FROM "User"
    WHERE "ownerId" = ${input.ownerId} AND "isVirtual" = true AND "walletBalance" >= ${totalAmount}
    LIMIT 1
    FOR UPDATE SKIP LOCKED
  )
  RETURNING id, "walletBalance"
`;

      const buyer = updatedUsers[0];
      if (!buyer) {
        throw new Error("Insufficient balance");
      }

      // 3. Decrement Product inventory
      await tx.arena.update({
        where: { id: arena.id },
        data: {
          stock: {
            decrement: input.quantity,
          },
        },
      });

      // 4. Create Order receipt
      const order = await tx.order.create({
        data: {
          userId: buyer.id,
          ownerId: input.ownerId,
          arenaId: arena.id,
          productId: input.productId ?? "test-product-id",
          quantity: input.quantity,
          totalAmount: totalAmount,
          status: "COMPLETED",
        },
      });

      // 5. Append immutable ledger audit entry
      await tx.walletTransaction.create({
        data: {
          userId: buyer.id,
          orderId: order.id,
          amount: totalAmount,
          type: "DEBIT",
          balanceAfter: buyer.walletBalance,
        },
      });

      return { success: true, orderId: order.id, buyerId: buyer.id, totalAmount };
    },
    {
      maxWait: 15000,
      timeout: 30000,
    }
  );
  await orderQueue.add('order.completed', {
    orderId: result.orderId,
    userId: result.buyerId,
    productId: input.productId ?? "test-product-id",
    totalAmount: result.orderId, // or pass totalAmount from service if returned
  });

  return { success: true, orderId: result.orderId };
}