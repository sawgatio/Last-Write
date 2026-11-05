import { Router } from "express";
import { handleCopilotChat } from "../controllers/ai.controller.js";

const router = Router();

router.post("/chat",handleCopilotChat);

export default router;