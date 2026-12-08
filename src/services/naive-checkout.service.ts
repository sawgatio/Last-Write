import { prisma } from "../config/db.js";
import { getOrCreateUserArena } from "./arena.service.js";

export async function processNaiveCheckout(input: {
  ownerId: number;
  productId?: string;
  quantity: number;
}) {
  if (input.quantity <= 0 || !Number.isInteger(input.quantity)) {
    throw new Error("Quantity must be greater than 0");
  }

  // 1. Read Arena WITHOUT a lock (intentional TOCTOU vulnerability)
  const arena = await getOrCreateUserArena(input.ownerId);

  if (arena.stock < input.quantity) {
    throw new Error("Insufficient stock (Sold Out)");
  }

  const totalAmount = arena.pricePaisa * input.quantity;

  // 2. Pick a funded virtual buyer WITHOUT a lock
  const buyer = await prisma.user.findFirst({
    where: {
      ownerId: input.ownerId,
      isVirtual: true,
      walletBalance: { gte: totalAmount },
    },
  });

  if (!buyer) {
    throw new Error("Insufficient funds");
  }

  // 3. Independent non-transactional writes (vulnerable to race conditions)
  const updatedBuyer = await prisma.user.update({
    where: { id: buyer.id },
    data: { walletBalance: { decrement: totalAmount } },
  });

  await prisma.arena.update({
    where: { id: arena.id },
    data: { stock: { decrement: input.quantity } },
  });

  const order = await prisma.order.create({
    data: {
      userId: buyer.id,
      ownerId: input.ownerId,
      arenaId: arena.id,
      productId: input.productId ?? "test-product-id",
      quantity: input.quantity,
      totalAmount,
      status: "COMPLETED",
    },
  });

  await prisma.walletTransaction.create({
    data: {
      userId: buyer.id,
      orderId: order.id,
      amount: totalAmount,
      type: "DEBIT",
      balanceAfter: updatedBuyer.walletBalance,
    },
  });

  return { success: true, orderId: order.id };
}