import { pushTokenSchema } from "@repo/shared";
import { Router } from "express";
import { prisma } from "../db";
import { requireAuth } from "../middleware/auth";

export const pushRouter = Router();
pushRouter.use(requireAuth);

/**
 * A phone says "send this person's notifications here". If the phone was
 * registered to someone else (a different account logged in on it before), it
 * moves to the person logged in now.
 */
pushRouter.post("/", async (req, res) => {
  const { token } = pushTokenSchema.parse(req.body);
  await prisma.pushToken.upsert({
    where: { token },
    create: { token, userId: req.userId },
    update: { userId: req.userId },
  });
  res.status(204).end();
});

/** A phone stops receiving this person's notifications (they logged out on it). */
pushRouter.delete("/", async (req, res) => {
  const { token } = pushTokenSchema.parse(req.body);
  await prisma.pushToken.deleteMany({ where: { token, userId: req.userId } });
  res.status(204).end();
});
