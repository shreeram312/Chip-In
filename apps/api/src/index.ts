import { createApp } from "./app";
import { prisma } from "./db";
import { env } from "./env";

// 0.0.0.0 so phones on the same Wi-Fi can reach the API, not just this machine.
const server = createApp().listen(env.PORT, "0.0.0.0", () => {
  console.log(`API listening on http://localhost:${env.PORT}`);
});

async function shutdown() {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
