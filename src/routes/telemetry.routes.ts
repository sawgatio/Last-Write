import { Router } from "express";
import {
  handleGetTelemetry,
  handleTelemetryReset,
  handleTelemetryStream,
} from "../controllers/telemetry.controller.js";
import { requireAdmin } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/", handleGetTelemetry);
router.get("/stream", handleTelemetryStream);
router.post("/reset", requireAdmin, handleTelemetryReset);

export default router;