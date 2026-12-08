import { Router } from "express";
import {
  handleGetArena,
  handleUpdateArenaConfig,
} from "../controllers/arena.controller.js";

const router = Router();

router.get("/", handleGetArena);
router.patch("/config", handleUpdateArenaConfig);

export default router;