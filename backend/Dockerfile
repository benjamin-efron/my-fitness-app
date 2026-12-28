# The backend, ready to run. It's built from the top of the repo, where the lockfile is:
# compose.yaml does that, or run `docker build -f backend/Dockerfile .` there.
FROM node:22-slim

ENV NODE_ENV=production
WORKDIR /repo

# Only what the backend needs to run. This comes before the code, so changing code doesn't
# install the packages again.
COPY package.json package-lock.json ./
COPY backend/package.json backend/
RUN npm ci --workspace backend --omit=dev && npm cache clean --force

COPY backend/src backend/src

# This user comes with the Node image, and can't change the files above.
USER node
WORKDIR /repo/backend

# Inside a container, 127.0.0.1 can't be reached from outside it.
ENV HOST=0.0.0.0 PORT=3000
EXPOSE 3000

# Run Node directly, not through npm, so it gets the signal to stop.
CMD ["node", "src/index.ts"]
