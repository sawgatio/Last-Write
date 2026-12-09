import { prisma } from "../config/db.js";

export interface ArenaConfigInput {
    stock: number,
    pricePaisa: number,
    virtualUsers: number
}

export class ConflictError extends Error {
    statusCode = 409;
    constructor(message: string){
        super(message);
        this.name = "ConflictError";
    }
}

export async function getOrCreateUserArena(ownerId: number){
    let arena;
    try {
      arena = await prisma.arena.upsert({
        where: { ownerId },
        update: {},
        create: {
          ownerId,
          stock: 10,
          pricePaisa: 10_000,
          virtualUsers: 10,
          status: "IDLE",
        },
      });
    } catch (error: any) {
      if (error?.code === "P2002") {
        arena = await prisma.arena.findUnique({ where: { ownerId } });
      }
      if (!arena) throw error;
    }

  const botCount = await prisma.user.count({
    where: { ownerId, isVirtual: true },
  });

  if (botCount === 0) {
    await prisma.user.createMany({
      data: Array.from({ length: arena.virtualUsers }, (_, i) => ({
        firstName: `Bot ${i + 1}`,
        lastName: `Owner-${ownerId}`,
        isVirtual: true,
        ownerId,
        walletBalance: arena.pricePaisa * 2,
      })),
    });
  }

  return arena;

}

export async function updateArenaConfig(ownerId:number,input:ArenaConfigInput){

    await getOrCreateUserArena(ownerId);

    return prisma.$transaction(
        async(tx) =>{
            const rows = await tx.$queryRaw<Array<{id:number; status:string}>>`
            SELECT id,status FROM "Arena" WHERE "ownerId" = ${ownerId} FOR UPDATE
            `;
            const arena = rows[0];

            if(!arena){
                throw new Error("Arena not found");
            }

            if(arena.status === "RUNNING"){
                throw new ConflictError("Cannot update arena config while a brust is running");
            }

            const updateArena = await tx.arena.update({
                where: {id: arena.id},
                data: {
                    stock: input.stock,
                    pricePaisa: input.pricePaisa,
                    virtualUsers: input.virtualUsers
                },
            });
            
            const existingCount = await tx.user.count({
                where: {ownerId, isVirtual:true},
            });

            const targetWallet = input.pricePaisa * 2;

            if(existingCount < input.virtualUsers){
                const toCreate = Array.from(
                    { length: input.virtualUsers - existingCount},
                    (_, i) => ({
                        firstName: `Bot ${existingCount + i + 1}`,
                        lastName: `Owner-${ownerId}`,
                        isVirtual:true,
                        ownerId,
                        walletBalance: targetWallet,
                    })
                );

                await tx.user.createMany({data: toCreate });
            }

            await tx.user.updateMany({
                where: {ownerId, isVirtual:true},
                data: {walletBalance: targetWallet},
            });
            return updateArena;
        },
        {
            maxWait: 15000,
            timeout: 30000,
        }

    ) 
}