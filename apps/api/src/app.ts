import cors from "cors";
import express from "express";
import { errorHandler, notFound } from "./middleware/error";
import { authRouter } from "./routes/auth";
import { expensesRouter } from "./routes/expenses";
import { tripsRouter } from "./routes/trips";

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "100kb" }));

  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });
  app.use("/auth", authRouter);
  app.use("/trips", tripsRouter);
  app.use("/trips", expensesRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
