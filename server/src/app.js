import express from "express";
import path from "path";
import fs from "fs";
import cors from "cors";
import cookieParser from "cookie-parser";
import { fileURLToPath } from "url";
import { FRONTEND_ORIGIN, isProd } from "./config.js";
import { HttpError } from "./middleware/httpError.js";

import authRoutes from "./routes/auth.js";
import usersRoutes from "./routes/users.js";
import messagesRoutes from "./routes/messages.js";
import uploadRoutes from "./routes/upload.js";
import subscriptionRoutes from "./routes/subscription.js";
import channelsRoutes from "./routes/channels.js";
import spidiRoutes from "./routes/spidi.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.set("trust proxy", 1);

const origins = FRONTEND_ORIGIN.split(",")
  .map((s) => s.trim())
  .filter(Boolean);
app.use(
  cors({
    origin: origins.length ? origins : true,
    credentials: true,
  })
);

app.use(express.json({ limit: "4mb" }));
app.use(express.urlencoded({ extended: true, limit: "4mb" }));
app.use(cookieParser());

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "wintozo", env: isProd ? "production" : "development" });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/messages", messagesRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/subscription", subscriptionRoutes);
app.use("/api/channels", channelsRoutes);
app.use("/api/spidi", spidiRoutes);

const uploadsPath = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadsPath)) {
  fs.mkdirSync(uploadsPath, { recursive: true });
}
app.use("/uploads", express.static(uploadsPath));

/** SPA из корня репозитория — тот же хост на Render = cookie + wss без cross-site */
const clientRoot = path.join(__dirname, "..", "..");
const indexPath = path.join(clientRoot, "index.html");
if (fs.existsSync(indexPath)) {
  app.use(express.static(clientRoot));
  app.use((req, res, next) => {
    if (req.method !== "GET") return next();
    if (
      req.path.startsWith("/api") ||
      req.path.startsWith("/uploads") ||
      req.path.startsWith("/health") ||
      req.path.startsWith("/ws")
    ) {
      return next();
    }
    return res.sendFile(indexPath);
  });
}

app.use((_req, _res, next) => {
  next(new HttpError(404, "Не найдено"));
});

app.use((err, _req, res, _next) => {
  const status = err.status && Number.isFinite(err.status) ? err.status : 500;
  const message = status === 500 && isProd ? "Внутренняя ошибка сервера" : err.message || "Ошибка";
  if (status >= 500) {
    console.error("[api]", err);
  } else {
    console.warn("[api]", status, err.message);
  }
  res.status(status).json({ error: message, message });
});

export default app;
