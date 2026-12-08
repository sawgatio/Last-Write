import { Router } from "express";
import {
  handleGetMyOrderById,
  handleListMyOrders,
} from "../controllers/order.controller.js";

const router = Router();

router.get("/me", handleListMyOrders);
router.get("/:id", handleGetMyOrderById);

export default router;