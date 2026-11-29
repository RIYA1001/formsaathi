FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY . .
RUN npx wxt prepare && npm run compile && npm run build

FROM busybox:1.37
COPY --from=build /app/.output/chrome-mv3/ /bundle/
CMD ["sh", "-ec", "cp -R /bundle/. /export/"]
