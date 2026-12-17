FROM node:22-bookworm-slim
WORKDIR /app
COPY server.mjs forms.mjs index.html app.mjs language.mjs styles.css ./
COPY api ./api
CMD ["node", "server.mjs"]
