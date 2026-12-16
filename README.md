# Test Bot — Umrah Webhook Lab

A small standalone chat sandbox for sending questions to the existing Umrah tenant chatbot webhook and displaying the actual backend response.

## Webhook contract
- URL: `https://leads.amaavigo.com/api/webhooks/chatbot/{webhookId}`
- Auth: `Authorization: Bearer {apiSecret}`
- `GET` verifies credentials; `POST` sends `{ message, conversationId?, history, visitor }`.
- Find tenant credentials in Umrah Lead Generation → Settings → Chatbot Integration.

## Vercel environment
Required: `AI_BOT_ACCESS_PASSWORD` (long random password). Optional server-side credentials: `UMRAH_CHATBOT_WEBHOOK_URL` and `UMRAH_CHATBOT_API_SECRET` (set both or neither). Optional origin allowlist: `UMRAH_ALLOWED_WEBHOOK_ORIGINS`, default `https://leads.amaavigo.com`.

When server-side webhook vars are absent, credentials can be entered into the UI and are held only in the current tab's memory. They are sent over HTTPS to this app's proxy and are not stored in browser storage or logged.

Node.js 22.x. No external npm dependencies or frontend build step.

## Rich response testing
Renders text, basic Markdown, image galleries, tables, reply buttons and attachment links. Unknown fields remain visible in diagnostics (long strings truncated). Browser image loading does not forward credentials. Upload one JPEG, PNG, WebP or GIF up to 2 MB; the proxy forwards `attachments: [{type:"image", mimeType, filename, data}]` with base64 data. The live tenant must support that request contract. No tenant backend changes are included.

## Sun Global rich webhook replies

The QA tester renders `contentVersion: sun-global-rich-v1` and ordered `contentBlocks` before the legacy text fallback, using existing safe DOM text, gallery and table components. Approved media URLs must use HTTPS, the selected webhook origin and `/api/sun-global-media/` with a 64-character token. No HTML injection or separate browser Bearer requests are needed. The old generic response parser remains in place for other tenants. Images expire after 15 minutes; a fresh message can obtain new references. Deploy the updated Lead-Gen backend as well as this tester to exercise the new contract.
