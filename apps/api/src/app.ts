import cors from "cors";
import express from "express";
import { errorHandler, notFound } from "./middleware/error";
import { authRouter } from "./routes/auth";
import { createNeonPhotoStore, type PhotoStore } from "./lib/photos";
import { expoPushSender, type PushSender } from "./lib/push";
import { expensesRouter } from "./routes/expenses";
import { pushRouter } from "./routes/push";
import { tripsRouter } from "./routes/trips";

type Options = {
  /** How notifications are delivered. Tests pass a recorder instead of the real service. */
  sendPush?: PushSender;
  /** Where trip photos go. Tests pass an in-memory store; null turns photos off. */
  photoStore?: PhotoStore | null;
};

export function createApp({
  sendPush = expoPushSender,
  photoStore = createNeonPhotoStore(),
}: Options = {}) {
  const app = express();
  app.locals.sendPush = sendPush;
  app.locals.photoStore = photoStore;
  app.use(cors());
  // A photo upload is far bigger than any other request, so only its route
  // accepts a large body. The general limit below then leaves it alone.
  app.use("/trips/:tripId/photo", express.json({ limit: "6mb" }));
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
