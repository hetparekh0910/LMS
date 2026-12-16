const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export const getToken = () => localStorage.getItem("access");
export function setTokens(access: string, refresh?: string) {
  localStorage.setItem("access", access);
  if (refresh) localStorage.setItem("refresh", refresh);
}
export function clearTokens() {
  localStorage.removeItem("access");
  localStorage.removeItem("refresh");
}

async function refresh() {
  const r = localStorage.getItem("refresh");
  if (!r) return false;
  const res = await fetch(API + "/auth/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken: r }),
  });
  if (!res.ok) return false;
  const j = await res.json();
  setTokens(j.accessToken, j.refreshToken);
  return true;
}

export async function api<T = any>(method: string, url: string, body?: unknown): Promise<T> {
  const run = () =>
    fetch(API + url, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  let res = await run();
  if (res.status === 401 && (await refresh())) res = await run();
  if (res.status === 204) return undefined as T;
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? res.statusText);
  return json as T;
}

export const money = (paise: number, cur = "INR") =>
  paise === 0 ? "Free" : new Intl.NumberFormat("en-IN", { style: "currency", currency: cur }).format(paise / 100);

export function loadRazorpay() {
  return new Promise<void>((resolve, reject) => {
    if ((window as any).Razorpay) return resolve();
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Could not load Razorpay Checkout"));
    document.body.appendChild(s);
  });
}