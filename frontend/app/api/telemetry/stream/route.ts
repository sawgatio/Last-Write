import { auth } from "@clerk/nextjs/server";

export async function GET(req: Request) {
  const { getToken } = await auth();
  const token = await getToken();
  const { searchParams } = new URL(req.url);
  const guestId = searchParams.get("guestId")?.trim();

  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  } else if (guestId && /^[a-zA-Z0-9_-]{8,64}$/.test(guestId)) {
    headers["X-Guest-Id"] = guestId;
  }

  const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";
  const upstream = await fetch(`${apiBase}/api/telemetry/stream`, {
    headers,
    cache: "no-store",
  });

  if (!upstream.ok || !upstream.body) {
    return new Response("Telemetry upstream unavailable", { status: upstream.status });
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}