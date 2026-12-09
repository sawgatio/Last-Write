import  express, { type NextFunction, type Request, type Response } from "express";
import { requireUser, requireUserOrGuest, requireAdmin } from "../middlewares/auth.middleware.js";
import checkoutRoutes from "../routes/checkout.routes.js";
import arenaRoutes from "../routes/arena.routes.js";
import telemetryRoutes  from "../routes/telemetry.routes.js";
import aiRoutes from "../routes/ai.routes.js"
import { clerkMiddleware } from "@clerk/express";
import orderRoutes from "../routes/order.routes.js";
import cors from "cors";


const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:3001")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

const app = express();
app.use(cors({ 
    origin: allowedOrigins,
    credentials:true,
    exposedHeaders: ["X-Cache-Lookup"] 

}));
app.use(express.json());
app.use(clerkMiddleware());

app.use("/api/checkout", requireUserOrGuest, checkoutRoutes);
app.use("/api/telemetry", requireUserOrGuest, telemetryRoutes);
app.use("/api/ai", requireUser, aiRoutes);
app.use("/api/arena", requireUserOrGuest, arenaRoutes);
app.use("/api/orders", requireUserOrGuest, orderRoutes);

app.get("/api/auth/me",requireUser,(req:Request,res:Response) =>{
    return res.status(200).json({success:true, user:req.user});
})

app.get("/api/auth/admin-check",requireUser,requireAdmin,(req:Request,res:Response)=>{
    return res.status(200).json({success:true,message:"Admin verified"});
})

app.get("/",(req:Request,res:Response)=>{
    res.send("Hello World");
});

app.get("/health",(req:Request,res:Response)=>{
    res.status(200).json({status:"ok"});
});


export default app;