# docker/frontend.dev.Dockerfile
FROM node:22-alpine
WORKDIR /app

COPY frontend/package.json frontend/package-lock.json* ./
RUN npm ci || npm install

# Don't copy source in dev dockerfile, will mount via volume
EXPOSE 80

# The port is configured via args
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "80"]
