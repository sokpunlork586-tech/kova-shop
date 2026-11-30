FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

ARG VITE_API_BASE_URL=http://localhost:8000
ARG VITE_STOREFRONT_URL=http://localhost:3000/
ARG VITE_SENTRY_DSN=
ARG VITE_APP_ENV=production
ARG VITE_APP_RELEASE=kova-admin@1.0.0

ENV VITE_API_BASE_URL=${VITE_API_BASE_URL} \
    VITE_STOREFRONT_URL=${VITE_STOREFRONT_URL} \
    VITE_SENTRY_DSN=${VITE_SENTRY_DSN} \
    VITE_APP_ENV=${VITE_APP_ENV} \
    VITE_APP_RELEASE=${VITE_APP_RELEASE}

RUN npm run build

FROM nginx:1.27-alpine AS runtime

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:80/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
