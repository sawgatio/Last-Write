import "dotenv/config";
import { prisma } from "../config/db.js";
import { redis } from "../config/redis.js";
import { GoogleGenAI,Type,type FunctionDeclaration ,type Content, type Tool} from "@google/genai";
import crypto from "crypto";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
});

export async function diagnoseOrderState(input: {userId:number, orderId?:number}){
    const [user, orders, transaction] = await Promise.all([
        prisma.user.findUnique({
            where: {id: input.userId},
        }),
        prisma.order.findMany({
            where: {
                userId: input.userId,
                ...(input.orderId ? { id: input.orderId } : {}),
            },
        orderBy: {createdAt: "desc"},
        take:5,
        }),
        prisma.walletTransaction.findMany({
            where: {userId: input.userId},
            orderBy:{createdAt:"desc"},
            take:5,
        }),
    ]);

    return {
        userExists:Boolean(user),
        walletBalance: user?.walletBalance ?? 0,
        orders,
        transaction,
    }

}

export async function executeAtomicRefund(input: {orderId:number,userId:number}){
    if(!Number.isInteger(input.userId)){
        throw new Error ("userId is required to process a refund");
    }
    const output = await prisma.$transaction(
        async (tx) =>{
            const orders = await tx.$queryRaw<Array<{id:number,userId:number,productId:string,quantity:number,totalAmount:number,status:string}>>`
                Select id,"userId","productId",quantity,"totalAmount",status FROM "Order" WHERE id=${input.orderId} FOR UPDATE`;

                const order = orders[0];
                if(!order){
                    throw new Error("Order not found");
                }
                if(order.userId !== input.userId){
                    throw new Error ("Order not found")
                }
                if(order.status === "CANCELLED"){
                    throw new Error("Order is already refunded/cancelled");
                }
                if(order.status !== "COMPLETED"){
                    throw new Error("Only Completed orders can be refunded");
                }
                    await tx.order.update({
                        where:{
                            id: order.id
                        },
                        data:{
                            status:"CANCELLED"
                        }
                    });
                    
                    await tx.product.update({
                        where:{
                            id:order.productId
                        },
                        data:{
                            quantity:{
                                increment:order.quantity
                            }
                        }
                    })
                    const updatedUser = await tx.user.update({
                        where:{
                            id: order.userId
                        },
                        data:{
                            walletBalance:{increment: order.totalAmount}
                        }
                    })

                   await tx.walletTransaction.create({
                    data:{
                        userId: order.userId,
                        orderId:order.id,
                        amount:order.totalAmount,
                        type:"CREDIT",
                        balanceAfter:updatedUser.walletBalance
                    }
                   })
                   return {success:true,refundedOrderId:order.id,amountRefunded:order.totalAmount,newBalance:updatedUser.walletBalance};
                },

                {
      maxWait: 15000,
      timeout: 30000,
    }
    )
    return output;

}

export function estimateTokens(text:string):number{

    let tokenCount = Math.ceil(text.length/4);
    if(tokenCount > 500){
        throw new Error ("Prompt length exceeded accepted value")
    }
    return tokenCount;
}

export function getPromptCacheKey(prompt: string): string | null{

    const normalized = prompt.trim().toLowerCase();
    if(normalized.includes("user") || normalized.includes("order") || normalized.includes("refund")){
        return null;
    }

    const hash = crypto.createHash("sha256").update(normalized).digest("hex");
    return `ai:cache:${hash}`
}

const copilotTools:FunctionDeclaration[] = [
    {
        name:"diagnoseOrderState",
        description:"Check a user's wallet balance, recent orders, and transactions.",
        parameters:{
            type:Type.OBJECT,
            properties:{
                userId:{type: Type.INTEGER, description:"The user ID"},
                orderId:{type: Type.INTEGER, description:"Optional order ID"},
            },
            required:["userId"],
        }
    },
    {
        name:"executeAtomicRefund",
        description:"Execute an atomic ACID refund for a COMPLETED order, restoring product stock and crediting the user's wallet.",
        parameters:{
            type: Type.OBJECT,
            properties:{
                orderId:{type:Type.INTEGER, description:"The order ID to refund"},
            },
            required:["orderId"],
        },
    }
];

async function generateWithFallback(params: {contents: string | Content[]; tools?:Tool[]}){
    const models = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite", "gemini-2.5-flash"];
    let lastError:any;

    for(const model of models){
        try{
            return await ai.models.generateContent({
                model,
                contents:params.contents,
                ...(params.tools ? {config: {tools: params.tools}} : {}),
            });
        }catch(err:any){
            console.warn(`[AI Fallback] Model ${model} failed (${err.status ?? err.message}), trying next...`);
            lastError = err;
        }
    }
    throw lastError;

}

export async function runCopilotChat(input: {prompt: string; userId?:number}){
    const estimatedInputTokens =  estimateTokens(input.prompt);
    const cacheKey = getPromptCacheKey(input.prompt);
    if(cacheKey){
       const cachedReply = await redis.get(cacheKey); 
       if(cachedReply){
        return {reply: cachedReply, cacheHit: true,estimatedInputTokens};
       }
    }
    const userId = Number(input.userId ?? 2099);

    const contents:Content[] = [
        {role: "user",parts:[{text: `User (default userId=${userId}) says:${input.prompt}`}]}
    ];
    const tools: Tool[] = [{ functionDeclarations: copilotTools }];

    let toolCalled: string | null = null;
    let toolResult: unknown = null;

    let response = await generateWithFallback({contents,tools});

       for(let i = 0; i < 3; i++){
        const call = response.functionCalls?.[0];
        if(!call) break; 

        toolCalled = call.name ?? null;
        try{
            if(call.name === "diagnoseOrderState"){
                const args = call.args as { orderId?: number};
                toolResult = await diagnoseOrderState({
                    userId, 
                    ...(args.orderId ? {orderId: Number(args.orderId)} : {}),
                });
            }else if(call.name === "executeAtomicRefund"){
                const args = call.args as { orderId: number};
                toolResult = await executeAtomicRefund({
                    orderId: Number(args.orderId),
                    userId, 
                });
            }else{
                toolResult = {error: `Unknown tool: ${call.name}`};
            }
        }catch(err:any){
            toolResult = {error: err.message || "Tool execution failed"};
        }

        const modelContent = response.candidates?.[0]?.content;
        if(modelContent) contents.push(modelContent);
        contents.push({
            role: "user",
            parts: [{ functionResponse: { name: call.name ?? "", response: { result: toolResult } } }],
        });

        response = await generateWithFallback({ contents, tools });
    }

    if(toolCalled){
        return {
            reply: response.text ?? "Processed request.",
            cacheHit: false,
            toolCalled,
            toolResult,
            estimatedInputTokens,
        };
    }

    const reply = response.text ?? "No response generated.";
    if(cacheKey){
        await redis.set(cacheKey, reply,"EX", 86400);
    }
    return {
        reply,
        cacheHit: false,
        toolCalled:null,
        estimatedInputTokens
    }
}


console.log("Google GenAI initialized successfully");

