import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../env";
import { HttpError } from "../lib/http-error";

declare global {
  namespace Express {
    interface Request {
      /** Set by requireAuth. */
      userId: string;
    }
  }
}

const TOKEN_LIFETIME = "60d";

export function signToken(userId: string): string {
  return jwt.sign({ sub: userId }, env.JWT_SECRET, { expiresIn: TOKEN_LIFETIME });
}

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;
  if (!token) throw new HttpError(401, "Please log in");
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    if (typeof payload === "string" || typeof payload.sub !== "string") {
      throw new Error("Malformed token");
    }
    req.userId = payload.sub;
  } catch {
    throw new HttpError(401, "Your session has expired. Please log in again");
  }
  next();
}
