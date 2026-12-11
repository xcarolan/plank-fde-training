import { connection } from "next/server";
import { config } from "@/lib/config";
import { databaseIsUp } from "@/lib/db";

export async function GET() {
  // Wait for a real request so Next.js answers from the running server
  // instead of prerendering the response at build time.
  await connection();
  const database = await databaseIsUp();
  return Response.json(
    {
      status: database ? "ok" : "error",
      database: database ? "ok" : "unreachable",
      commit: config.commit,
    },
    // 503 tells load balancers and uptime checks to stop sending traffic here.
    { status: database ? 200 : 503 },
  );
}
