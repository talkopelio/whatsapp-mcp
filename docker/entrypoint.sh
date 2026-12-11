#!/bin/sh
# wrangler dev reads secrets and vars from .dev.vars; copy the ones that are set from the environment.
set -e
if [ "${#OWNER_PASSWORD}" -lt 12 ]; then
  echo "OWNER_PASSWORD must be set in .env and be at least 12 characters (use a long random one)." >&2
  exit 1
fi
umask 077
: > .dev.vars
for k in OWNER_PASSWORD PIN ALLOWED_REDIRECT_HOSTS TIMEZONE DEFAULT_COUNTRY_CODE; do
  eval "v=\${$k-}"
  [ -n "$v" ] && printf '%s=%s\n' "$k" "$v" >> .dev.vars
done
# --local-upstream makes the Worker see https://$PUBLIC_HOST as its origin, which the OAuth metadata is built from
exec npx wrangler dev --ip 0.0.0.0 --port 8787 --persist-to /data \
  --local-upstream "$PUBLIC_HOST" --upstream-protocol https --show-interactive-dev-session=false
