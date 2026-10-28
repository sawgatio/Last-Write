import { Router } from "express";
import {handleNaiveCheckout} from "../controllers/checkout.controller.js";


const router = Router();
router.post("/naive",handleNaiveCheckout);

export default router;
