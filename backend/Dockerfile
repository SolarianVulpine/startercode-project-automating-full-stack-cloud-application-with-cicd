# Multi-stage Dockerfile for Node.js + TypeScript backend
FROM node:18-alpine AS build
WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install --silent

# Copy source and compile
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# Production image
FROM node:18-alpine
WORKDIR /app

# Copy only production deps and built code

COPY package*.json ./
COPY --from=build /app/dist ./dist

RUN npm install --only=production --silent

ENV NODE_ENV=production
EXPOSE 3001
CMD ["node", "dist/index.js"]
