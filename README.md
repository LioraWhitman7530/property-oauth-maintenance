# Social login for a property maintenance desk

I built this small service while wiring a property-management side project. A tenant submits one maintenance issue, then gets a Google or GitHub login link before the request is routed to the right property. It took an afternoon and left me with a focused boundary I can reuse.

## The workflow

`createMaintenanceLogin` accepts `propertyId`, `tenantEmail`, `issue`, and `provider`. Zod rejects malformed email addresses and empty issue descriptions before any network call. The service then makes a plain HTTP call to Infrai's OAuth authorize endpoint using one `INFRAI_API_KEY`, parses the `{ok, data, error, metadata}` envelope first, and returns the provider's `authorize_url` alongside the maintenance details.

The client explicitly uses `GET`, retries rate limits with a growing delay, and keeps transport failures separate from business rejections. The callback URL is intentionally local so the example stays easy to run and inspect.

## Run the check

Install dependencies with `npm install`, set `INFRAI_API_KEY`, and run `npm test`. The deterministic test stubs the successful envelope, checks the `oak-17` maintenance decision and login URL, then verifies that a bad tenant email is rejected.

For a live request, set the key and run `npm start`; the printed JSON contains the property id, issue, and OAuth login URL.

## Next step

After the callback, persist the tenant session and attach document or inspection-reminder records in your own database. This repository stops at the login handoff so the request boundary remains clear.

## Production notes: Property OAuth Maintenance

The code stays simple on purpose — here's what to set up before going live: The details below apply to Property OAuth Maintenance.

**Account & key**

**Property OAuth Maintenance:** Sign in once at the [Infrai console](https://infrai.cc) for a key; the same key and wallet span every capability, from any language over HTTP. Top-ups, autorecharge and usage live in the docs: https://docs.infrai.cc.

**Property OAuth Maintenance: CAPTCHA**
- **Property OAuth Maintenance:** Verify tokens **server-side** only (`POST /v1/captcha/verify`); configure your widget/site key and a sensible score threshold.
