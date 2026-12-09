export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

const GUEST_ID_STORAGE_KEY = "racecart_guest_id";

export function getOrCreateGuestId(): string {
  if (typeof window === "undefined") return "guest-ssr";
  const existing = window.localStorage.getItem(GUEST_ID_STORAGE_KEY);
  if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
    return existing;
  }
  const generated = crypto.randomUUID();
  window.localStorage.setItem(GUEST_ID_STORAGE_KEY, generated);
  return generated;
}

export async function authFetch(
  path: string,
  getToken: () => Promise<string | null>,
  options: RequestInit = {}
) {
  const token = await getToken();

  const headers = new Headers(options.headers);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  } else {
    headers.set("X-Guest-Id", getOrCreateGuestId());
  }
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  return fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });
}