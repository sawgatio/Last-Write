import { prisma } from "../config/db.js";

export async function processAtomicCheckout(input: { userId: number; productId: string; quantity: number }) {
    if(input.quantity <= 0 || !Number.isInteger(input.quantity)){
            throw new Error("Quantity must be greater than zero");
        }
    return await prisma.$transaction(async (tx) => {
        const products = await tx.$queryRaw<Array<{id: string; price: number; quantity: number}>>`SELECT id, price, quantity FROM "Product" WHERE id=${input.productId} FOR UPDATE`;
        
        const product = products[0];

        if(!product || product.quantity < input.quantity){
            throw new Error("Product not available in sufficient quantity");
        }

        const totalAmount = product.price * input.quantity;

        const users = await tx.$queryRaw<Array<{id: number; walletBalance: number}>>`SELECT id, "walletBalance" FROM "User" WHERE id=${input.userId} FOR UPDATE`;

        const user = users[0];

        if(!user || user.walletBalance < totalAmount){
            throw new Error("Insufficient balance");
        }

        const updatedUser = await tx.user.update({
        where:{
            id:input.userId
        },
        data:{
            walletBalance:{
                decrement: totalAmount
            }
        }
    })

    await tx.product.update({
        where:{
            id:input.productId
        },
        data:{
            quantity: {
                decrement: input.quantity
            }
        }
    })

    const order = await tx.order.create({
        data:{
            userId:input.userId,
            productId:input.productId,
            quantity:input.quantity,
            totalAmount:totalAmount,
            status:"COMPLETED"
        }
    })

    await tx.walletTransaction.create({
        data:{
            userId:input.userId,
            orderId:order.id,
            amount:totalAmount,
            type:"DEBIT",
            balanceAfter:updatedUser.walletBalance
        }
    })
    return {success:true, orderId:order.id}

    },
{
    maxWait: 15000, // Maximum time to wait for acquiring locks (in milliseconds)
    timeout: 30000, // Maximum time for the entire transaction to complete (in milliseconds)
})
}