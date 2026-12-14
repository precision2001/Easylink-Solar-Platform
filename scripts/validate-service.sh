#!/bin/bash
# CodeDeploy ValidateService. The new process must answer before the deploy
# is marked successful. A failure here fails the deployment instead of
# leaving a site that only returns 500.
set -uo pipefail

cd /home/ubuntu/easylink-solar/web

PORT=3000
if [ -f .env ]; then
  # shellcheck disable=SC2002
  val=$(grep -E '^PORT=' .env | tail -1 | cut -d= -f2- | tr -d '"' | tr -d "'" | tr -d '[:space:]')
  if [ -n "$val" ]; then
    PORT="$val"
  fi
fi

for _ in $(seq 1 30); do
  if curl -sf -o /dev/null --max-time 5 "http://127.0.0.1:${PORT}/installers/landing"; then
    echo "Health check passed on port ${PORT}."
    exit 0
  fi
  sleep 2
done

echo "Health check failed: nothing healthy on 127.0.0.1:${PORT}." >&2
pm2 status easylink-solar || true
exit 1
