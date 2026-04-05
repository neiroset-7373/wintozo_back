import mongoose from "mongoose";
import { MONGODB_URI } from "./config.js";

export async function connectDb() {
  if (!MONGODB_URI) {
    throw new Error("MONGODB_URI is not set");
  }
  mongoose.set("strictQuery", true);
  await mongoose.connect(MONGODB_URI);
  console.log("[db] MongoDB connected");
}

export function isDbReady() {
  return mongoose.connection.readyState === 1;
}
