import cors from "cors";
import express from "express";
import { errorHandler, notFound } from "./middleware/error";
import { authRouter } from "./routes/auth";
import { expoPushSender, type PushSender } from "./lib/push";
import { expensesRouter } from "./routes/expenses";
import { pushRouter } from "./routes/push";
import { tripsRouter } from "./routes/trips";

type Options = {
  /** How notifications are delivered. Tests pass a recorder instead of the real service. */
  sendPush?: PushSender;
};

export function createApp({ sendPush = expoPushSender }: Options = {}) {
  const app = express();
  app.locals.sendPush = sendPush;
  app.use(cors());
  app.use(express.json({ limit: "100kb" }));

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });
  app.use("/auth", authRouter);
  app.use("/trips", tripsRouter);
  app.use("/trips", expensesRouter);
  app.use("/push-tokens", pushRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
