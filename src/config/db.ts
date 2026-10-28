import net from "node:net";
import dns from "node:dns";

// Fix Node.js 20+ Happy Eyeballs autoSelectFamily issue with IPv6 / cross-region latency
if (net.setDefaultAutoSelectFamily) {
    net.setDefaultAutoSelectFamily(false);
}
if (net.setDefaultAutoSelectFamilyAttemptTimeout) {
    net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
}
dns.setDefaultResultOrder("ipv4first");

import "dotenv/config";
import pg from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const connectionString = process.env.DATABASE_URI;

if (!connectionString) {
    throw new Error("DATABASE_URI is not configured");
}

const pool = new pg.Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 30000,
    idleTimeoutMillis: 10000,
    allowExitOnIdle: true,
});

pool.on("error", (err) => {
    console.error("Unexpected error on idle pg client:", err);
});

const adapter = new PrismaPg(pool, {
    disposeExternalPool: true,
});

export const prisma = new PrismaClient({ adapter });
