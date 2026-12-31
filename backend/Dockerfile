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

# Lets AWS Lambda run this image, by turning what Lambda sends into ordinary requests. Anywhere
# else, nothing starts it. The digest is there so what's in it can't change by itself.
COPY --from=public.ecr.aws/awsguru/aws-lambda-adapter:1.1.0@sha256:17cfd08eff1dfea3f6a9a1e9c65fdac80aa4919b6085e746615530f43f57d2f1 \
  /lambda-adapter /opt/extensions/lambda-adapter

# This user comes with the Node image, and can't change the files above.
USER node
WORKDIR /repo/backend

# Inside a container, 127.0.0.1 can't be reached from outside it.
ENV HOST=0.0.0.0 PORT=3000
EXPOSE 3000

# Run Node directly, not through npm, so it gets the signal to stop.
CMD ["node", "src/index.ts"]
