import type { Request, Response } from "express";
import { runCopilotChat } from "../services/ai-copilot.service.js";

export async function handleCopilotChat(req:Request, res:Response){
    try{
        const {prompt,userId} = req.body;
        if(typeof prompt !== "string" || prompt.trim() == ""){
            return res.status(400).json({
                error:"Invalid prompt"
            });
        }

        const result = await runCopilotChat({prompt:prompt.trim(),
            ...(userId ? {userId: Number(userId)} : {})
        });
        return res.status(200).json(result);
    }catch(error:any){
        return res.status(400).json({
            success:false,
            error:error.message || "AI Copilot error"
        })

    }
}