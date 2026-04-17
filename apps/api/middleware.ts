import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { JWT_PUBLIC_KEY } from "./config";

export function authMiddleware(req: Request, res: Response, next: NextFunction) {
    const authHeader = req.headers["authorization"];
    if (!authHeader) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const token = authHeader.startsWith("Bearer ")
        ? authHeader.slice("Bearer ".length)
        : authHeader;

    try {
        const decoded = jwt.verify(token, JWT_PUBLIC_KEY);
        console.log(decoded);
        if (!decoded || typeof decoded === "string" || !decoded.sub) {
            return res.status(401).json({ error: "Unauthorized" });
        }

        req.userId = decoded.sub as string;
        next();
    } catch {
        return res.status(401).json({ error: 'Unauthorized' });
    }
}