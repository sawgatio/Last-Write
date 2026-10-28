import {prisma }from "./config/db.js";

async function seed(){
    try {
        const user = await prisma.user.create({
            data:{
                email:"aman@lastwrite.dev",
                firstName:"Aman",
                lastName:"Dev",
                walletBalance:5000000
            }
        });

        const product = await prisma.product.create({
            data:{
                name:"iPhone 16 Flash Drop",
                price:8000,
                quantity:5
            }
        });
        console.log(user,product);
    }catch(error){
        console.error("Error seeding data:", error);
    }
}

seed().catch((error) => {
    console.error("Error running seed function:", error);
    process.exit(1);
})