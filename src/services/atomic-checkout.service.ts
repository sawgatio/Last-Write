import { prisma } from "../config/db.js";
import { orderQueue } from '../queues/order.queue.js';


export async function processAtomicCheckout(input: { userId: number; productId: string; quantity: number }) {
  if (input.quantity <= 0 || !Number.isInteger(input.quantity)) {
    throw new Error("Quantity must be greater than zero");
  }

  const result =  await prisma.$transaction(
    async (tx) => {
      // 1. Lock & check Product inventory
      const products = await tx.$queryRaw<Array<{ id: string; price: number; quantity: number }>>`
        SELECT id, price, quantity FROM "Product" WHERE id = ${input.productId} FOR UPDATE
      `;

      const product = products[0];
      if (!product || product.quantity < input.quantity) {
        throw new Error("Product not available in sufficient quantity");
      }

      const totalAmount = product.price * input.quantity;

      // 2. Atomic conditional wallet deduction (locks & updates User in a single round-trip)
      const updatedUsers = await tx.$queryRaw<Array<{ walletBalance: number }>>`
        UPDATE "User"
        SET "walletBalance" = "walletBalance" - ${totalAmount}
        WHERE id = ${input.userId} AND "walletBalance" >= ${totalAmount}
        RETURNING "walletBalance"
      `;

      const updatedUser = updatedUsers[0];
      if (!updatedUser) {
        throw new Error("Insufficient balance");
      }

      // 3. Decrement Product inventory
      await tx.product.update({
        where: { id: input.productId },
        data: {
          quantity: {
            decrement: input.quantity,
          },
        },
      });

      // 4. Create Order receipt
      const order = await tx.order.create({
        data: {
          userId: input.userId,
          productId: input.productId,
          quantity: input.quantity,
          totalAmount: totalAmount,
          status: "COMPLETED",
        },
      });

      // 5. Append immutable ledger audit entry
      await tx.walletTransaction.create({
        data: {
          userId: input.userId,
          orderId: order.id,
          amount: totalAmount,
          type: "DEBIT",
          balanceAfter: updatedUser.walletBalance,
        },
      });

      return { success: true, orderId: order.id , totalAmount};
    },
    {
      maxWait: 15000,
      timeout: 30000,
    }
  );
  await orderQueue.add('order.completed', {
      orderId: result.orderId,
      userId: input.userId,
      productId: input.productId,
      totalAmount: result.orderId, // or pass totalAmount from service if returned
    });

    return { success: true, orderId: result.orderId };
}