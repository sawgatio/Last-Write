import type{ Request,Response,NextFunction } from "express";
import {getAuth} from "@clerk/express"
import type {User} from "@prisma/client"
import {prisma} from "../config/db.js"


declare global {
    namespace Express {
        interface Request{
            user?: User;
        }
    }
}

export async function requireUser(req:Request, res:Response, next:NextFunction) {
    try{
        const {userId: clerkId} = getAuth(req);

        if(!clerkId){
            return res.status(401).json({
                success:false,
                error: "UNAUTHENTICATED",
            });
        }

        const user = await prisma.user.upsert({
            where:{ clerkId },
            update:{},
            create:{
                clerkId,
                walletBalance:100_000,
            }
        });
        req.user = user;
        return next();
    }catch(error){
        console.error("Auth middleware error:", error);
        return res.status(500).json({
            success:false,
            message:"Authentication check failed",
        });
    } 
}

export function requireAdmin(req:Request,res:Response,next:NextFunction){
    if(!req.user || req.user.role !== "ADMIN"){
        return res.status(403).json({
            success:false,
            error:"FORBIDDEN: Admin access required",
        });
    }
    return next();
    
}