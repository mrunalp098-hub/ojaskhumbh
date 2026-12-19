# OJAS 360

Your Complete Kumbh Companion for the Nashik–Trimbakeshwar Simhastha Kumbh Mela 2027.

## Configuring OJAS AI

OJAS AI runs strictly behind server-side Express endpoints (`GET /api/ojas-ai/status` and `POST /api/ojas-ai`). The frontend never calls an AI provider directly and never receives an API key.

### Environment Variables

Set these variables in the server environment (see `.env.example` for placeholders):

- `AI_API_KEY` (optional): Server-side provider API key. If omitted, the server falls back to `GEMINI_API_KEY`.
- `GEMINI_API_KEY` (optional): Standard Gemini server-side API key secret.
- `AI_MODEL` (optional): Configurable model identifier. Defaults to `gemini-3.5-flash-lite`.
- `APP_URL` (optional): Public origin URL used in the CORS allowlist for `/api/ojas-ai`.

### Demo Mode

If neither `AI_API_KEY` nor `GEMINI_API_KEY` is configured on the server, `GET /api/ojas-ai/status` returns `{ "demo": true }` and `POST /api/ojas-ai` streams clearly labelled sample answers (`"Demo mode: sample answers, not live AI"`). The UI displays a visible Demo mode badge and banner so sample answers are never presented as live AI.

### Security & Privacy Safeguards

- **Validation**: Incoming chat payloads are validated with `zod` (last 20 messages max, 1,000 characters max per message, empty messages rejected, ASCII control characters stripped).
- **Rate Limits**: 20 requests per minute and 200 requests per day per IP address, returning HTTP `429` with a `Retry-After` header.
- **CORS**: Restricted to the application's own host, `APP_URL`, and `localhost` / `127.0.0.1` for local development.
- **Privacy**: Server logs store only anonymous metadata (language code, timestamp, topic category, message length, and demo flag). Message text and personal data are never logged or persisted in the database. Active conversation history lives strictly in the visitor's browser `sessionStorage` and can be cleared immediately with **Delete conversation**.
- **Safe Rendering**: Assistant markdown renders through pure React JSX (`SafeMarkdown`) without raw HTML injection. Only internal application paths and `https://` URLs are rendered as links.
- **Grounding**: Live replies pull read-only published `destinations`, verified official `events`, and verified `facilities` from Firestore (cached briefly in memory).

### Interactive Map (Optional)

Set the public client token `VITE_MAPBOX_TOKEN` (a `pk.*` token only; never a secret `sk.*` token) to enable interactive map tiles on `/map`. If omitted, the app renders a friendly `"Map not configured"` list view.
