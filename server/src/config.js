import dotenv from "dotenv";

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const NODE_ENV = process.env.NODE_ENV || "development";
const isProd = NODE_ENV === "production";

const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "https://wintozo.onrender.com";
const MONGODB_URI = process.env.MONGODB_URI;
const JWT_SECRET = process.env.JWT_SECRET || (isProd ? null : "dev-only-secret-change-in-prod");
const JWT_EXPIRES = process.env.JWT_EXPIRES || "30d";
const COOKIE_NAME = "wintozo_token";

if (isProd && !JWT_SECRET) {
  console.error("[config] FATAL: JWT_SECRET is required in production");
  process.exit(1);
}

export {
  PORT,
  NODE_ENV,
  isProd,
  FRONTEND_ORIGIN,
  MONGODB_URI,
  JWT_SECRET,
  JWT_EXPIRES,
  COOKIE_NAME,
};
