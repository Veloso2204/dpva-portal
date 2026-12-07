# Bot do DPVA — imagem Node simples (worker, sem porta HTTP).
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
CMD ["node", "index.js"]
