import { Router } from "express";
import { handleTelemetryReset, handleTelemetryStream } from "../controllers/telemetry.controller.js";
import { requireAdmin } from "../middlewares/auth.middleware.js";

const router = Router();


router.get("/stream",handleTelemetryStream);
router.post("/reset",requireAdmin, handleTelemetryReset);

export default router;