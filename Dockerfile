# GrantFlow — Node HTTP server for the public page, owner login and grant-service workspace.
# EasyPanel builds this image and serves it on port 80.
FROM node:24-alpine
WORKDIR /app
ENV PORT=80 DATA_DIR=/data
COPY server.js api.js store.js portal.js index.html thanks.html workspace.html robots.txt sitemap.xml ./
COPY css ./css
COPY js ./js
COPY assets ./assets
# The mounted data volume arrives owned by root: fix ownership, then drop to the node user.

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null 2>&1 || exit 1

CMD ["sh", "-c", "mkdir -p /data && chown -R node:node /data && exec su -s /bin/sh node -c 'exec node server.js'"]
