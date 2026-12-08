import { auth } from "@clerk/nextjs/server";


export async function GET() {
  const { getToken } = await auth();
  const token = await getToken();

  if (!token) {
    return new Response("Unauthorized", { status: 401 });
  }

  const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
  const upstream = await fetch(`${apiBase}/api/telemetry/stream`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });

  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}