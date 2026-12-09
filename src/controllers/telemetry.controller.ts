import type { Request, Response } from "express";
import { getSystemTelemetry, resetSystemState } from "../services/telemetry.service.js";
import { resetUserArenaToDefault } from "../services/arena.service.js";

export async function handleGetTelemetry(req: Request, res: Response) {
    try {
        const stats = await getSystemTelemetry(req.user!.id);
        return res.status(200).json({ success: true, data: stats });
    } catch (error) {
        console.error("Telemetry snapshot error:", error);
        return res.status(500).json({
            success: false,
            error: "Failed to fetch telemetry",
        });
    }
}

export async function handleTelemetryStream(req:Request,res:Response){

    
    res.setHeader("Content-Type","text/event-stream");
    res.setHeader("Cache-Control","no-cache");
    res.setHeader("Connection","keep-alive");
    res.flushHeaders();

    const sendStats = async () =>{
        try{
            const stats = await getSystemTelemetry(req.user!.id);
            res.write(`data: ${JSON.stringify(stats)}\n\n`)
        }catch(error){
            console.error("Telemetry stream error:", error);
        }
    }
    await sendStats();
    const intervalId = setInterval(sendStats,1000);

    req.on("close",()=>{
        clearInterval(intervalId);
        res.end();
    })
}

export async function handleTelemetryReset(req:Request, res:Response){
    try{
        const [result] = await Promise.all([
            resetSystemState(),
            resetUserArenaToDefault(req.user!.id),
        ]);
        return res.status(200).json(result);
    }catch(error){
        return res.status(500).json({
            success: false,
            error:"Failed to reset state"
        })
    }
}