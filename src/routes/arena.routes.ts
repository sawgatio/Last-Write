import { Router } from "express";
import {
  handleGetArena,
  handleUpdateArenaConfig,
} from "../controllers/arena.controller.js";
import { requireUser } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/", handleGetArena);
router.patch("/config", requireUser, handleUpdateArenaConfig);

export default router;