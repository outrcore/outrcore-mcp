FROM node:20-alpine
WORKDIR /app
COPY package.json index.mjs ./
ENTRYPOINT ["node", "index.mjs"]
