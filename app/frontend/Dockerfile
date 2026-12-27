FROM node:22-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./

RUN npm ci

COPY . .

RUN npm run build


FROM nginx:alpine AS runtime

# Apply available security updates to affected Alpine packages.
RUN apk upgrade --no-cache busybox busybox-binsh ssl_client zlib

COPY nginx-main.conf /etc/nginx/nginx.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=build /app/dist /usr/share/nginx/html

# Run the Nginx master and worker processes without root privileges.
USER 101:101

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1

# Start Nginx directly without writable initialization scripts.
ENTRYPOINT ["nginx"]
CMD ["-g", "daemon off;"]
