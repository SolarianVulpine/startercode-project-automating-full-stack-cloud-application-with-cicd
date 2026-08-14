FROM node:18-alpine AS build
WORKDIR /app

# Install dependencies (use package-lock if available)
COPY package*.json ./
RUN npm install --silent

# Copy source and build
COPY . .
ARG REACT_APP_API_URL
ENV REACT_APP_API_URL=${REACT_APP_API_URL}
RUN npm run build

# Stage 2: serve with nginx
FROM nginx:stable-alpine AS production
COPY --from=build /app/build /usr/share/nginx/html

# Add a small nginx conf to support SPA routing (rewrite to index.html)
COPY nginx/default.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
