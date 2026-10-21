# ---------- lesson-service ----------
FROM node:24-alpine

ENV NODE_ENV=production
WORKDIR /app

# Install only production dependencies (uses package-lock.json)
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy the source code
COPY . .

# Do not run as root inside the container
USER node

EXPOSE 3004

# Docker checks this endpoint to know if the service is healthy
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3004/health || exit 1

CMD ["node", "server.js"]
