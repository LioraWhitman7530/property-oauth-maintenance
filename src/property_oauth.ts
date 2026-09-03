import { z } from "zod";

const requestSchema = z.object({
  propertyId: z.string().min(1),
  tenantEmail: z.string().email(),
  issue: z.string().min(3),
  provider: z.enum(["google", "github"])
});

type Envelope<T> = { ok: boolean; data?: T; error?: { code?: string; message?: string }; metadata?: unknown };

export async function oauthAuthorizeUrl(provider: "google" | "github", returnTo: string, redirectUri: string): Promise<string> {
  const key = process.env.INFRAI_API_KEY;
  if (!key) throw new Error("INFRAI_API_KEY is required");
  const url = new URL("https://api.infrai.cc/v1/auth/oauth/authorize_url");
  url.searchParams.set("provider", provider);
  url.searchParams.set("return_to", returnTo);
  url.searchParams.set("redirect_uri", redirectUri);
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await fetch(url, { method: "GET", headers: { Authorization: `Bearer ${key}` } });
    const env = await response.json() as Envelope<{ authorize_url?: string }>;
    if (!env.ok) throw new Error(env.error?.message ?? env.error?.code ?? "OAuth request rejected");
    if (response.status === 429) {
      const retryAfter = Number(response.headers.get("retry-after") ?? "1");
      await new Promise((resolve) => setTimeout(resolve, Math.max(1, retryAfter) * 1000 * (attempt + 1)));
      continue;
    }
    if (!response.ok) throw new Error(`OAuth transport error: ${response.status}`);
    const authorizeUrl = env.data?.authorize_url;
    if (!authorizeUrl) throw new Error("OAuth response did not include authorize_url");
    return authorizeUrl;
  }
  throw new Error("OAuth request rate limited");
}

export async function verifyTenantCaptcha(token: string): Promise<void> {
  const key = process.env.INFRAI_API_KEY;
  if (!key) throw new Error("INFRAI_API_KEY is required");
  const response = await fetch("https://api.infrai.cc/v1/captcha/verify", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ widget_record_id: "tenant-login-widget", token, action: "tenant-login" })
  });
  const env = await response.json() as Envelope<unknown>;
  if (!env.ok) throw new Error(env.error?.message ?? env.error?.code ?? "Captcha rejected");
  if (!response.ok) throw new Error(`Captcha transport error: ${response.status}`);
}

export async function createMaintenanceLogin(input: unknown): Promise<{ propertyId: string; issue: string; loginUrl: string }> {
  const request = requestSchema.parse(input);
  await verifyTenantCaptcha("local-demo-token");
  const loginUrl = await oauthAuthorizeUrl(request.provider, `/properties/${request.propertyId}/maintenance`, "http://localhost:3000/oauth/callback");
  return { propertyId: request.propertyId, issue: request.issue, loginUrl };
}

if (process.argv[1]?.endsWith("property_oauth.ts")) {
  const input = { propertyId: "oak-17", tenantEmail: "tenant@example.com", issue: "Leaking kitchen tap", provider: "google" as const };
  createMaintenanceLogin(input).then((result) => console.log(JSON.stringify(result, null, 2))).catch((error: Error) => { console.error(error.message); process.exitCode = 1; });
}
