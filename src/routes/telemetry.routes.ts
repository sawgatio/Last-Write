import { Router } from "express";
import { handleTelemetryReset, handleTelemetryStream } from "../controllers/telemetry.controller.js";

const router = Router();


router.get("/stream",handleTelemetryStream);
router.post("/reset",handleTelemetryReset);

export default router;