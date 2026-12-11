# Runs the Worker outside Cloudflare, on workerd via `wrangler dev` (local mode). See "Run it with Docker" in the README.
# Durable Objects (SQLite) and KV live in /data.
FROM node:22-bookworm-slim@sha256:bb1bfa8eeb0ecbb463fc52f1b689d147b73f53cc57ab6cf0d22eb27504e27070

# libsignal is a git dependency pinned over ssh; fetch it over https instead
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && git config --global url."https://github.com/".insteadOf "ssh://git@github.com/"

WORKDIR /app
COPY package.json package-lock.json ./
COPY scripts ./scripts
RUN npm ci --no-audit --no-fund
COPY . .
RUN mkdir -p /data && chown -R node:node /app /data
USER node

ENV PUBLIC_HOST=localhost
HEALTHCHECK --interval=60s --timeout=5s CMD node -e "fetch('http://127.0.0.1:8787/llms.txt').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
EXPOSE 8787
VOLUME /data
ENTRYPOINT ["sh", "docker/entrypoint.sh"]
