import type { Request, Response } from "express";
import { processNaiveCheckout } from "../services/naive-checkout.service.js";
import { processAtomicCheckout } from "../services/atomic-checkout.service.js";

function parseQuantity(body: any): number | null {
  const parsed = Number(body?.quantity ?? 1);
  if (!Number.isInteger(parsed) || parsed <= 0) return null;
  return parsed;
}

function formatCheckoutError(error: unknown): string {
  const msg = error instanceof Error ? error.message : "Unknown error";

  if (msg.includes("arena_stock_non_negative")) {
    return "Race condition caught by DB: Stock cannot go negative";
  }
  if (msg.includes("user_wallet_non_negative")) {
    return "Race condition caught by DB: Wallet balance cannot go negative";
  }
  if (msg.includes("Invalid `prisma.")) {
    return "Database transaction conflict";
  }
  return msg;
}

export async function handleNaiveCheckout(req: Request, res: Response) {
  try {
    const quantity = parseQuantity(req.body);
    if (!quantity) {
      return res.status(400).json({ success: false, error: "Invalid input" });
    }

    const productId =
      typeof req.body?.productId === "string" && req.body.productId.trim()
        ? req.body.productId.trim()
        : "test-product-id";

   const result = await processNaiveCheckout({
  ownerId: req.user!.id,
  productId,
  quantity,
});
    return res.status(201).json(result);
  } catch (error) {
    return res.status(400).json({
      success: false,
      error: formatCheckoutError(error)
    });
  }
}

export async function handleAtomicCheckout(req: Request, res: Response) {
  try {
    const quantity = parseQuantity(req.body);
    if (!quantity) {
      return res.status(400).json({ success: false, error: "Invalid input" });
    }

    const productId =
      typeof req.body?.productId === "string" && req.body.productId.trim()
        ? req.body.productId.trim()
        : "test-product-id";

    const result = await processAtomicCheckout({
      ownerId: req.user!.id,
      productId,
      quantity,
    });
    return res.status(201).json(result);
  } catch (error) {
    return res.status(400).json({
      success: false,
      error: formatCheckoutError(error),
    });
  }
}