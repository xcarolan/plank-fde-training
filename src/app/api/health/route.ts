import { config } from "@/lib/config";

export async function GET() {
  return Response.json({ status: "ok", commit: config.commit });
}
