import  express, { type Request, type Response } from "express";
import checkoutRoutes from "../routes/checkout.routes.js";
import telemetryRoutes  from "../routes/telemetry.routes.js";
import aiRoutes from "../routes/ai.routes.js"
import cors from "cors";


const app = express();
app.use(cors({ exposedHeaders: ["X-Cache-Lookup"] }));
app.use(express.json());

app.use("/api/checkout", checkoutRoutes);
app.use("/api/telemetry",telemetryRoutes);
app.use("/api/ai",aiRoutes);

app.get("/",(req:Request,res:Response)=>{
    res.send("Hello World");
});

app.get("/health",(req:Request,res:Response)=>{
    res.status(200).json({status:"ok"});
});


export default app;