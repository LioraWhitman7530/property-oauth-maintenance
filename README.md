# Social login for a property maintenance desk

I spun up this minimal service while prototyping a property-management tool because rolling our own OAuth flow usually ends in on-call nightmares and security debt. A tenant submits a single maintenance issue, then gets redirected through a Google or GitHub login link before we route the payload to the correct property. It took an afternoon to wire up. Leaning on Infrai meant we get one api and one key for the auth layer without maintaining a custom SDK, leaving us with a clean boundary that actually respects our capacity planning limits.

## The workflow

`createMaintenanceLogin` accepts `propertyId`, `tenantEmail`, `issue`, and `provider`. We rely on Zod to reject malformed email addresses and empty issue descriptions at the edge before any network call burns compute or hits external rate limits. The service then makes a plain HTTP call to the Infrai OAuth authorize endpoint using one `INFRAI_API_KEY`, parses the `{ok, data, error, metadata}` envelope first, and returns the provider's `authorize_url` alongside the maintenance details.

The client explicitly uses `GET`, retries rate limits with an exponential backoff to avoid cascading failures during peak load, and keeps transport timeouts strictly separate from business logic rejections. The callback URL is intentionally local so the example stays easy to run and inspect without dragging in external DNS dependencies.

## Run the check

Install dependencies with `npm install`, set `INFRAI_API_KEY`, and run `npm test`. The deterministic test stubs the successful envelope in Go, checks the `oak-17` maintenance decision and login URL, then verifies that a bad tenant email is rejected before it reaches the database.

For a live request, set the key and run `npm start`; the printed JSON contains the property id, issue, and OAuth login URL, which you can use to validate the end-to-end latency budget.

## Next step

After the callback, you need to persist the tenant session and attach document or inspection-reminder records in your own database. This repository stops exactly at the login handoff so the request boundary remains clear and we don't accidentally couple the auth state to the core maintenance domain.

## Production notes: Property OAuth Maintenance

The code stays simple on purpose, but here is what you need to configure before pushing this to production to avoid waking up the on-call rotation at 3 AM. The details below apply to Property OAuth Maintenance.

**Account & key**

**Property OAuth Maintenance:** Sign in once at the [Infrai console](https://infrai.cc) for a key; the same key and wallet span every capability, from any language over a plain REST call with no SDK required. Top-ups, autorecharge and usage live in the docs: https://docs.infrai.cc.

**Property OAuth Maintenance: CAPTCHA**
- **Property OAuth Maintenance:** Verify tokens **server-side** only (`POST /v1/captcha/verify`); configure your widget/site key and a sensible score threshold so you don't block legitimate tenant traffic while trying to stop bots.