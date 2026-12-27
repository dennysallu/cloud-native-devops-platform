FROM node:22-alpine3.25 AS dependencies

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci --omit=dev && npm cache clean --force


FROM alpine:3.25 AS runtime

# Apply available security updates to affected Alpine packages.
RUN apk upgrade --no-cache busybox busybox-binsh ssl_client

# Install only the system libraries required by the Node.js runtime.
RUN apk add --no-cache libstdc++ libgcc ca-certificates

# Preserve the non-root identity used by the official Node.js image.
RUN addgroup -S -g 1000 node \
    && adduser -S -D -u 1000 -G node node

# Copy the Node.js executable without npm or other package managers.
COPY --from=dependencies /usr/local/bin/node /usr/local/bin/node

ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    APP_VERSION=2.0.0

WORKDIR /app

COPY --from=dependencies --chown=node:node /app/node_modules ./node_modules

COPY --chown=node:node package.json package-lock.json ./

COPY --chown=node:node src ./src

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD node -e "fetch('http://127.0.0.1:3000/healthz',{signal:AbortSignal.timeout(4000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "src/server.js"]
