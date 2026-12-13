FROM node:24-bookworm AS builder
WORKDIR /app
COPY package.json yarn.lock ./
COPY packages/ ./packages/
RUN yarn install --frozen-lockfile --non-interactive
COPY . .
RUN yarn run build

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/public /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q --spider http://127.0.0.1/ || exit 1
