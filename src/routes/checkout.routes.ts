import { Router } from "express";
import {handleNaiveCheckout} from "../controllers/checkout.controller.js";
import { handleAtomicCheckout } from "../controllers/checkout.controller.js";
import { idempotencyMiddleware } from "../middlewares/idempotency.middleware.js";

const router = Router();
router.post("/naive", idempotencyMiddleware, handleNaiveCheckout);
router.post('/atomic', idempotencyMiddleware, handleAtomicCheckout);

export default router;

