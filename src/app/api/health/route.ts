import { connection } from "next/server";
import { config } from "@/lib/config";

export async function GET() {
  // Wait for a real request so Next.js answers from the running server
  // instead of prerendering the response at build time.
  await connection();
  return Response.json({ status: "ok", commit: config.commit });
}
