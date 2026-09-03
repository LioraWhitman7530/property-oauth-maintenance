import assert from "node:assert/strict";
import { createMaintenanceLogin } from "../src/property_oauth.ts";

process.env.INFRAI_API_KEY = "test-key";
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  if (input === "https://api.infrai.cc/v1/captcha/verify") {
    assert.deepEqual(JSON.parse(String(init?.body)), {
      widget_record_id: "tenant-login-widget",
      token: "local-demo-token",
      action: "tenant-login"
    });
  }
  return new Response(JSON.stringify({ ok: true, data: { authorize_url: "https://accounts.example/login" } }), { status: 200, headers: { "content-type": "application/json" } });
};

const result = await createMaintenanceLogin({ propertyId: "oak-17", tenantEmail: "tenant@example.com", issue: "Leaking kitchen tap", provider: "google" });
assert.equal(result.propertyId, "oak-17");
assert.equal(result.loginUrl, "https://accounts.example/login");
await assert.rejects(() => createMaintenanceLogin({ propertyId: "oak-17", tenantEmail: "bad", issue: "x", provider: "google" }));
globalThis.fetch = originalFetch;
console.log("maintenance login validation passed");
