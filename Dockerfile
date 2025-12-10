FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3000
CMD ["node", "app.js", "--host", "0.0.0.0", "--port", "3000", "--cache", "/app/cache"]