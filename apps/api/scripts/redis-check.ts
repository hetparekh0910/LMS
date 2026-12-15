import path from "path";
import dotenv from "dotenv";
import IORedis from "ioredis";

dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

const r = new IORedis(process.env.REDIS_URL as string, {
  maxRetriesPerRequest: 1,
  connectTimeout: 8000,
});
r.on("error", (e) => console.log("redis error:", e.message));
r.ping()
  .then((x) => { console.log("PING ->", x); return r.quit(); })
  .catch((e) => { console.log("FAILED:", e.message); process.exit(1); });