import type { Request, Response } from "express";
import { z } from "zod";
import { parseRupeesToPaisa } from "../utils/money.js";
import {
  ConflictError,
  getOrCreateUserArena,
  resetUserArenaToDefault,
  updateArenaConfig,
} from "../services/arena.service.js";

const arenaConfigSchema = z.object({
  stock: z.coerce.number().int().min(1).max(10_000),
  virtualUsers: z.coerce.number().int().min(1).max(200),
  price: z.union([z.string(), z.number()]),
});

export async function handleGetArena(req: Request, res: Response) {
  try {
    const ownerId = req.user!.id;
    const arena = await getOrCreateUserArena(ownerId);
    return res.status(200).json({ success: true, data: arena });
  } catch (error: any) {
    return res
      .status(500)
      .json({ success: false, error: error.message || "Failed to fetch arena" });
  }
}

export async function handleUpdateArenaConfig(req: Request, res: Response) {
  try {
    const parsed = arenaConfigSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        error: "Invalid arena config",
        details: parsed.error.flatten().fieldErrors,
      });
    }

    let pricePaisa: number;
    try {
      pricePaisa = parseRupeesToPaisa(parsed.data.price);
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err.message });
    }

    if (pricePaisa < 1 || pricePaisa > 10_000_000) {
      return res.status(400).json({
        success: false,
        error: "Price must be between ₹0.01 and ₹100,000.00",
      });
    }

    const ownerId = req.user!.id;
    const updatedArena = await updateArenaConfig(ownerId, {
      stock: parsed.data.stock,
      virtualUsers: parsed.data.virtualUsers,
      pricePaisa,
    });

    return res.status(200).json({ success: true, data: updatedArena });
  } catch (error: any) {
    if (error instanceof ConflictError) {
      return res.status(409).json({ success: false, error: error.message });
    }
    return res
      .status(500)
      .json({ success: false, error: error.message || "Failed to update arena" });
  }
}

export async function handleResetArenaDefaults(req: Request, res: Response) {
  try {
    const ownerId = req.user!.id;
    const arena = await resetUserArenaToDefault(ownerId);
    return res.status(200).json({ success: true, data: arena });
  } catch (error: any) {
    if (error instanceof ConflictError) {
      return res.status(409).json({ success: false, error: error.message });
    }
    return res
      .status(500)
      .json({ success: false, error: error.message || "Failed to reset arena" });
  }
}