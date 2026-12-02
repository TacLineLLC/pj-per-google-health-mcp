# syntax=docker/dockerfile:1
# Fork: image for running this server over stdio under Arc Relay.
# No secrets are baked in. Set these at runtime (Arc Relay encrypted env vars):
#   GOOGLE_HEALTH_CLIENT_ID, GOOGLE_HEALTH_CLIENT_SECRET,
#   GOOGLE_HEALTH_REDIRECT_URI, GOOGLE_HEALTH_REFRESH_TOKEN
# Leave GOOGLE_HEALTH_SCOPES unset so only the read-only scopes apply.

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY src ./src
RUN npm run build

FROM node:22-bookworm-slim
ENV NODE_ENV=production \
    GOOGLE_HEALTH_MCP_TRANSPORT=stdio \
    GOOGLE_HEALTH_HEADLESS=true
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/dist ./dist
# Runs as the image's unprivileged "node" user. The token file it writes after a refresh lives in
# /home/node/.google-health-mcp and is lost on restart; GOOGLE_HEALTH_REFRESH_TOKEN reseeds it.
USER node
ENTRYPOINT ["node", "/app/dist/index.js"]
