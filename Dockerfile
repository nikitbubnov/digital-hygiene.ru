FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node package.json index.html ./
COPY --chown=node:node assets/ assets/
COPY --chown=node:node worker/ worker/
COPY --chown=node:node server/ server/
COPY --chown=node:node drizzle/ drizzle/
RUN mkdir -p /app/data && chown node:node /app /app/data
USER node
RUN npm run build
ENV HOST=0.0.0.0 DB_FILE=/app/data/site.sqlite
EXPOSE 3000
CMD ["node", "server/index.mjs"]
