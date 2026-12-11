import { connection } from "next/server";
import { config } from "@/lib/config";
import { query } from "@/lib/db";

export async function GET() {
  // Wait for a real request so Next.js answers from the running server
  // instead of prerendering the response at build time.
  await connection();
  try {
    await query("select 1");
  } catch (error) {
    // Log the cause on the server; the response only says the database is down.
    console.error("Health check: database unavailable", error);
    return Response.json(
      { status: "error", database: "down", commit: config.commit },
      { status: 503 },
    );
  }
  return Response.json({ status: "ok", commit: config.commit });
}
