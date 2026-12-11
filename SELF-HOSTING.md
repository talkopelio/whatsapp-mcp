# Self-hosting for one account, and connecting Claude

## 1. Deploy (Cloudflare Workers Paid, ~$5/mo)
```sh
npm ci
npx wrangler login
npx wrangler kv namespace create OAUTH_KV      # paste the id into wrangler.jsonc
openssl rand -base64 24 | npx wrangler secret put OWNER_PASSWORD   # save it in your password manager
npm run deploy
```
Do not set `OPEN_SIGNUP`, `LOGIN_URL` or `FEEDBACK_REPO`. Turn on 2FA for your Cloudflare account. Optional: attach a custom domain (see `wrangler.jsonc`).

## 2. Link WhatsApp
Open your Worker URL, sign in with the password, scan the QR code (WhatsApp > Linked Devices).

## 3. Connect Claude
- **Claude.ai / Claude Desktop:** Settings > Connectors > Add custom connector > `https://<your-worker>/mcp`, then sign in with your password.
- **Claude Code:** `claude mcp add --transport http whatsapp https://<your-worker>/mcp`, then `/mcp` to authenticate.
- Other clients: add their callback hostname to `ALLOWED_REDIRECT_HOSTS` (e.g. `"vars": {"ALLOWED_REDIRECT_HOSTS": "claude.ai,claude.com,localhost,127.0.0.1,[::1],chatgpt.com"}`).

## Docker alternative
`cp .env.example .env`, set `PUBLIC_HOST` and a 12+ char `OWNER_PASSWORD`, `docker compose up -d --build`, and put a TLS tunnel in front of 127.0.0.1:8787. Claude.ai needs a public https URL.
