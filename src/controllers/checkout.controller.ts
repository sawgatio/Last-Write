import type { Request, Response } from 'express';
import { processNaiveCheckout } from '../services/naive-checkout.service.js';

export async function handleNaiveCheckout(req:Request, res:Response){
    try{
        const {userId, productId, quantity } = req.body;
        if(!userId || !productId || !Number.isInteger(quantity) || quantity <= 0){
            return res.status(400).json({
                success:false,
                error:"Invalid input"
            })
        }
        const results = await processNaiveCheckout({userId:Number(userId), productId, quantity:Number(quantity)});

        return res.status(201).json(results);

    }catch(error){
        return res.status(400).json({
            success:false,
            error: error instanceof Error ? error.message : "Unknown error"
        })
    }
}