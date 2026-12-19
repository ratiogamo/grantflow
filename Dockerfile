# GrantFlow — static SPA served by nginx (no build step).
# Pure front-end clickable prototype; Easypanel builds this and serves on port 80.
FROM node:24-alpine
WORKDIR /app
ENV PORT=80
COPY server.js index.html workspace.html robots.txt sitemap.xml ./
COPY css ./css
COPY js ./js
COPY assets ./assets
USER node

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null 2>&1 || exit 1

CMD ["node", "server.js"]
