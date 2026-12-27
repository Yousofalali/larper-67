# Scaffold only — not on the critical path (see README.md)
FROM node:22-slim
WORKDIR /app
RUN npm install -g @elizaos/cli@1.7.2 || true
# Character + runtime config land here when this service is enabled.
CMD ["bash", "-lc", "echo 'eliza scaffold — enable via Railway one-tap' && sleep infinity"]
