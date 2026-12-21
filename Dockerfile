FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY . .
RUN npm run build && npm test

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data/trip
COPY --from=build /app/worker/index.js worker/index.js
COPY host.mjs ./
COPY src/door.html src/door.html
COPY drizzle/0000_trip.sql drizzle/0000_trip.sql
EXPOSE 8080
# Railway mounts the persistent volume as root. Only initialize the directory
# with privileges, then drop to the node user before starting the server.
CMD ["sh","-ec","mkdir -p /data/trip && chown node:node /data/trip && exec node host.mjs"]
