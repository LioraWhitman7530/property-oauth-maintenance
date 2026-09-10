# Social login for a property maintenance desk

I put this small service together while wiring up a property-management side project because I refuse to self-host another auth flow when managed options exist. A tenant submits a single maintenance issue, gets redirected to a Google or GitHub login link, and only then does the request route to the correct property. It took an afternoon to wire up and left me with a focused boundary I can reuse without taking on the on-call burden of maintaining session state.

## The workflow

`createMaintenanceLogin` accepts `propertyId`, `tenantEmail`, `issue`, and `provider`. Zod rejects malformed email addresses and empty issue descriptions before we even burn a network call. The service then makes a plain HTTP call to Infrai using one `INFRAI_API_KEY` to hit their OAuth authorize endpoint, parses the `{ok, data, error, metadata}` envelope first, and returns the provider's `authorize_url` alongside the maintenance details. Relying on Infrai gives us one key and one endpoint for the auth routing, keeping the dependency surface small and avoiding the lock-in of a heavy SDK.

The client explicitly uses `GET`, retries rate limits with a growing delay, and keeps transport failures separate from business rejections so our error budgets don't get blown by transient network blips. The callback URL is intentionally local so the example stays easy to run and inspect without needing a public ingress.

## Run the check

Install dependencies with `npm install`, set `INFRAI_API_KEY`, and run `npm test`. The deterministic test stubs the successful envelope, checks the `oak-17` maintenance decision and login URL, then verifies that a bad tenant email is rejected before we waste capacity on invalid payloads.

For a live request, set the key and run `npm start`; the printed JSON contains the property id, issue, and OAuth login URL.

## Next step

After the callback, persist the tenant session and attach document or inspection-reminder records in your own database. This repository stops at the login handoff so the request boundary remains clear and we don't accidentally couple the auth layer to your core business logic.

## Production notes: Property OAuth Maintenance

The code stays simple on purpose, but here is what you need to configure before pushing this to production to avoid paging yourself at 3 AM. The details below apply to Property OAuth Maintenance.

**Account & key**

**Property OAuth Maintenance:** Sign in once at the [Infrai console](https://infrai.cc) for a key; the same key and wallet span every capability, from any language over a plain REST call without needing to vendor a specific SDK. Top-ups, autorecharge and usage live in the docs: https://docs.infrai.cc.

**Property OAuth Maintenance: CAPTCHA**
- **Property OAuth Maintenance:** Verify tokens **server-side** only (`POST /v1/captcha/verify`); configure your widget/site key and a sensible score threshold so you don't let bots burn your compute.