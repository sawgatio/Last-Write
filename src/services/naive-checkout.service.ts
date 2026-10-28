import {prisma} from "../config/db.js";


export async function processNaiveCheckout(input:{userId:number, productId:string, quantity:number}){

    if(input.quantity <= 0){
        throw new Error("Quantity must be greater than zero");
    }

    const product = await prisma.product.findUnique({
        where:{
            id:input.productId
        }
    })

    if(!product || product.quantity < input.quantity){
        throw new Error("Product not available in sufficient quantity");
    }
    
    const user = await prisma.user.findUnique({
        where:{
            id:input.userId
        }
    })

    const totalAmount = product.price * input.quantity;

    if(!user || totalAmount > user.walletBalance){
        throw new Error("Insufficient funds");
    }

    const updatedUser = await prisma.user.update({
        where:{
            id:input.userId
        },
        data:{
            walletBalance:{
                decrement: totalAmount
            }
        }
    })

    await prisma.product.update({
        where:{
            id:input.productId
        },
        data:{
            quantity: {
                decrement: input.quantity
            }
        }
    })

    const order = await prisma.order.create({
        data:{
            userId:input.userId,
            productId:input.productId,
            quantity:input.quantity,
            totalAmount:totalAmount,
            status:"COMPLETED"
        }
    })

    await prisma.walletTransaction.create({
        data:{
            userId:input.userId,
            orderId:order.id,
            amount:totalAmount,
            type:"DEBIT",
            balanceAfter:updatedUser.walletBalance
        }
    })
    return {success:true, orderId:order.id}

}
