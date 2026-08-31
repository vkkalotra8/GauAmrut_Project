FROM node:22-alpine AS production

ENV NODE_ENV=production
WORKDIR /app

RUN apk add --no-cache mysql-client

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

COPY src ./src
COPY scripts ./scripts

RUN chown -R node:node /app
USER node

EXPOSE 5000

CMD ["node", "src/app.js"]
