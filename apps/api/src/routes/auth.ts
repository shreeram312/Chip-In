import {
  avatarSchema,
  loginSchema,
  registerSchema,
  type AuthResponse,
  type User,
} from "@repo/shared";
import bcrypt from "bcryptjs";
import { Router } from "express";
import { randomUUID } from "node:crypto";
import { isUniqueViolation, prisma } from "../db";
import { HttpError } from "../lib/http-error";
import { requireAuth, signToken } from "../middleware/auth";

export const authRouter = Router();

const publicUser = {
  id: true,
  name: true,
  email: true,
  avatarSeed: true,
  avatarLook: true,
} as const;

authRouter.post("/register", async (req, res) => {
  const input = registerSchema.parse(req.body);
  const passwordHash = await bcrypt.hash(input.password, 10);
  let user: User;
  try {
    user = await prisma.user.create({
      // A random seed gives every new person their own avatar.
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        avatarSeed: randomUUID(),
        avatarLook: input.avatarLook,
      },
      select: publicUser,
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new HttpError(409, "An account with this email already exists. Try logging in");
    }
    throw error;
  }
  const body: AuthResponse = { token: signToken(user.id), user };
  res.status(201).json(body);
});

authRouter.post("/login", async (req, res) => {
  const input = loginSchema.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  // Same message for both cases so nobody can probe which emails are registered.
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw new HttpError(401, "Wrong email or password");
  }
  const body: AuthResponse = {
    token: signToken(user.id),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarSeed: user.avatarSeed,
      avatarLook: user.avatarLook,
    },
  };
  res.json(body);
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId }, select: publicUser });
  if (!user) throw new HttpError(401, "Your account no longer exists. Please register again");
  res.json(user satisfies User);
});

/** Change your avatar: a different face (the app picks the new seed), or man/woman. */
authRouter.put("/me/avatar", requireAuth, async (req, res) => {
  const { avatarSeed, avatarLook } = avatarSchema.parse(req.body);
  const user = await prisma.user.update({
    where: { id: req.userId },
    data: { avatarSeed, avatarLook },
    select: publicUser,
  });
  res.json(user satisfies User);
});
