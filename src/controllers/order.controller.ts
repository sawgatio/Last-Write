import type { Request, Response } from "express";
import { getUserOrderById, listUserOrders } from "../services/order.service.js";

export async function handleListMyOrders(req: Request, res: Response) {
  try {
    const ownerId = req.user!.id;
    const cursorRaw = req.query.cursor;
    const limitRaw = req.query.limit;

    const cursor =
      typeof cursorRaw === "string" && /^\d+$/.test(cursorRaw)
        ? Number.parseInt(cursorRaw, 10)
        : undefined;

    const limit =
      typeof limitRaw === "string" && /^\d+$/.test(limitRaw)
        ? Number.parseInt(limitRaw, 10)
        : 20;

    const result = await listUserOrders(ownerId, cursor, limit);
    return res.status(200).json({ success: true, data: result });
  } catch (error: any) {
    return res
      .status(500)
      .json({ success: false, error: error.message || "Failed to fetch orders" });
  }
}

export async function handleGetMyOrderById(req: Request, res: Response) {
  try {
    const ownerId = req.user!.id;
    const orderId = Number.parseInt(String(req.params.id), 10);

    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ success: false, error: "Invalid order ID" });
    }

    const order = await getUserOrderById(ownerId, orderId);

    if (!order) {
      return res.status(404).json({ success: false, error: "Order not found" });
    }

    return res.status(200).json({ success: true, data: order });
  } catch (error: any) {
    return res
      .status(500)
      .json({ success: false, error: error.message || "Failed to fetch order" });
  }
}