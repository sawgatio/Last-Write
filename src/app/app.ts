import  express, { type Request, type Response } from "express";
import checkoutRoutes from "../routes/checkout.routes.js";
import telemetryRoutes  from "../routes/telemetry.routes.js";



const app = express();

app.use(express.json());

app.use("/api/checkout", checkoutRoutes);
app.use("/api/telemetry",telemetryRoutes);
app.use(express.static('public'));

app.get("/",(req:Request,res:Response)=>{
    res.send("Hello World");
});

app.get("/health",(req:Request,res:Response)=>{
    res.status(200).json({status:"ok"});
});


export default app;