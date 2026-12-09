import type { Request, Response, NextFunction } from "express";
import { getAuth } from "@clerk/express";
import type { User } from "@prisma/client";
import { prisma } from "../config/db.js";

const GUEST_ID_PATTERN = /^[a-zA-Z0-9_-]{8,64}$/;

declare global {
    namespace Express {
        interface Request {
            user?: User;
            isGuest?: boolean;
        }
    }
}

async function findOrCreateUserByClerkId(clerkId: string): Promise<User> {
    try {
        return await prisma.user.upsert({
            where: { clerkId },
            update: {},
            create: {
                clerkId,
                walletBalance: 100_000,
            },
        });
    } catch (error: any) {
        if (error?.code === "P2002") {
            const existing = await prisma.user.findUnique({ where: { clerkId } });
            if (existing) return existing;
        }
        throw error;
    }
}

function resolveGuestClerkId(req: Request): string {
    const headerGuestId = req.headers["x-guest-id"];
    const queryGuestId = req.query.guestId;
    const rawGuestId =
        typeof headerGuestId === "string"
            ? headerGuestId.trim()
            : typeof queryGuestId === "string"
              ? queryGuestId.trim()
              : "";

    if (GUEST_ID_PATTERN.test(rawGuestId)) {
        return `guest:${rawGuestId}`;
    }
    return "guest:default";
}

export async function requireUser(req: Request, res: Response, next: NextFunction) {
    try {
        const { userId: clerkId } = getAuth(req);

        if (!clerkId) {
            return res.status(401).json({
                success: false,
                error: "UNAUTHENTICATED",
            });
        }

        req.user = await findOrCreateUserByClerkId(clerkId);
        req.isGuest = false;
        return next();
    } catch (error) {
        console.error("Auth middleware error:", error);
        return res.status(500).json({
            success: false,
            message: "Authentication check failed",
        });
    }
}

export async function requireUserOrGuest(req: Request, res: Response, next: NextFunction) {
    try {
        const { userId: clerkId } = getAuth(req);

        if (clerkId) {
            req.user = await findOrCreateUserByClerkId(clerkId);
            req.isGuest = false;
            return next();
        }

        const guestClerkId = resolveGuestClerkId(req);
        req.user = await findOrCreateUserByClerkId(guestClerkId);
        req.isGuest = true;
        return next();
    } catch (error) {
        console.error("Guest/Auth middleware error:", error);
        return res.status(500).json({
            success: false,
            message: "Authentication check failed",
        });
    }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
    if (!req.user || req.user.role !== "ADMIN") {
        return res.status(403).json({
            success: false,
            error: "FORBIDDEN: Admin access required",
        });
    }
    return next();
}