import { Router } from "express";
import {
  handleGetArena,
  handleResetArenaDefaults,
  handleUpdateArenaConfig,
} from "../controllers/arena.controller.js";
import { requireUser } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/", handleGetArena);
router.patch("/config", requireUser, handleUpdateArenaConfig);
router.post("/reset-demo", handleResetArenaDefaults);

export default router;