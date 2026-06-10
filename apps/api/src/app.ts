import express, { type Express } from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import { pinoHttp } from "pino-http";
import { env } from "./env";
import { logger } from "./lib/logger";
import { localUploadsRoot } from "./lib/storage";
import { apiLimiter } from "./middleware/rate-limit";
import { errorHandler, notFoundHandler } from "./http/error-handler";
import { authRouter } from "./routes/auth.routes";
import { meRouter } from "./routes/me.routes";
import { workspacesRouter } from "./routes/workspaces.routes";
import { formsRouter } from "./routes/forms.routes";
import { publicRouter } from "./routes/public.routes";
import { invitesRouter } from "./routes/invites.routes";
import { uploadsRouter } from "./routes/uploads.routes";
import { v1Router } from "./routes/v1.routes";

export function createApp(): Express {
  const app = express();

  // Behind a proxy in prod; needed for correct req.ip + secure cookies.
  app.set("trust proxy", 1);

  app.use(helmet());
  app.use(
    cors({
      origin: env.WEB_ORIGIN, // CORS locked to the web origin (§6)
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser());
  app.use(pinoHttp({ logger }));

  // Liveness probe (no auth, no rate limit).
  app.get("/healthz", (_req, res) => {
    res.json({ status: "ok", uptime: process.uptime() });
  });

  // Stored uploads: served with long-lived immutable cache (keys are unique).
  // CORP must be cross-origin so the web app (different origin) can embed them.
  app.use(
    "/uploads",
    (_req, res, next) => {
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      next();
    },
    express.static(localUploadsRoot, {
      immutable: true,
      maxAge: "365d",
      index: false,
      fallthrough: false,
    }),
  );

  // General rate limit for the API surface.
  app.use("/api", apiLimiter);

  app.use("/api/auth", authRouter);
  app.use("/api/me", meRouter);
  app.use("/api/workspaces", workspacesRouter);
  app.use("/api/forms", formsRouter);
  app.use("/api/public", publicRouter);
  app.use("/api/invites", invitesRouter);
  app.use("/api/uploads", uploadsRouter);
  app.use("/api/v1", v1Router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
