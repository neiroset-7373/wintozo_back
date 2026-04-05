import http from "http";
import app from "./app.js";
import { PORT } from "./config.js";
import { connectDb } from "./db.js";
import { runSeed } from "./seed.js";
import { setupWebSocket } from "./ws/setup.js";

process.on("unhandledRejection", (reason) => {
  console.error("[unhandledRejection]", reason);
});

process.on("uncaughtException", (err) => {
  console.error("[uncaughtException]", err);
});

async function main() {
  console.log("[boot] Wintozo server starting…");
  await connectDb();
  await runSeed();

  const server = http.createServer(app);
  setupWebSocket(server);

  server.on("error", (err) => {
    console.error("[http] server error:", err);
  });

  server.listen(PORT, () => {
    console.log(`[http] listening on port ${PORT}`);
    console.log(`[ws] wss://…/ws — JWT (cookie или ?token=)`);
  });
}

main().catch((e) => {
  console.error("[fatal]", e);
  process.exit(1);
});
