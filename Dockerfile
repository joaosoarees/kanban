# syntax=docker/dockerfile:1

FROM node:24-bookworm-slim AS bun-version

COPY package.json /tmp/package.json
RUN node -p "require('/tmp/package.json').packageManager" > /bun-version

FROM node:24-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates git openssl \
  && rm -rf /var/lib/apt/lists/*

COPY --from=bun-version /bun-version /tmp/bun-version
RUN npm install --global --no-fund --no-audit "$(cat /tmp/bun-version)" \
  && rm /tmp/bun-version

USER node
WORKDIR /app
EXPOSE 3000
