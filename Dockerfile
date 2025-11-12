# Use official Node LTS image (from gcr if docker.io is unavailable, fallback to alpine)
FROM node:18-slim

# Install curl for healthcheck (Debian-based)
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*

# Create app directory
WORKDIR /usr/src/app

# Install app dependencies
COPY package.json package-lock.json* ./
RUN npm install --production --no-audit --no-fund

# Copy source
COPY . .

# Expose port
EXPOSE 3001

# Default env
ENV NODE_ENV=production
ENV PORT=3001

# Start the server
CMD ["node", "server.js"]
