import { prisma } from "../config/db.js";

export async function listUserOrders(
  ownerId: number,
  cursor?: number,
  limit = 20
) {
  const safeLimit = Math.min(Math.max(limit, 1), 50);

  const orders = await prisma.order.findMany({
    where: { ownerId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: safeLimit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });

  const hasMore = orders.length > safeLimit;
  const items = hasMore ? orders.slice(0, safeLimit) : orders;
  const nextCursor = hasMore ? items[items.length - 1]?.id ?? null : null;

  return { items, nextCursor };
}

export async function getUserOrderById(ownerId: number, orderId: number) {
  return prisma.order.findFirst({
    where: {
      id: orderId,
      ownerId,
    },
  });
}