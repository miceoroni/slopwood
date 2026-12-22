# The guide in a container: it runs on a virtual 720x480 screen, and docker/stream.js sends that
# screen and its sound out over HTTP. See "Docker" in README.md.

FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# electron is a devDependency; ffmpeg-static is optional and not used on Linux
RUN npm ci --include=dev --omit=optional --no-audit --no-fund && node node_modules/electron/install.js
COPY docker/package.json docker/package-lock.json ./docker/
RUN npm ci --prefix docker --no-audit --no-fund

FROM ubuntu:24.04
RUN apt-get update \
  && apt-get install -y --no-install-recommends \
    ca-certificates ffmpeg fonts-liberation pulseaudio pulseaudio-utils tini tzdata xvfb \
    libasound2t64 libatk-bridge2.0-0t64 libatk1.0-0t64 libcups2t64 libdrm2 libgbm1 libgtk-3-0t64 \
    libnspr4 libnss3 libxcomposite1 libxdamage1 libxfixes3 libxkbcommon0 libxrandr2 \
  && rm -rf /var/lib/apt/lists/* \
  && { userdel -r ubuntu 2>/dev/null || true; } \
  && useradd --uid 1000 --create-home guide

COPY --from=build /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY --from=build /app ./
COPY . .
# A checkout on Windows can give the script CRLF line ends, which Linux can't run.
RUN sed -i 's/\r$//' docker/entrypoint.sh && chmod +x docker/entrypoint.sh && mkdir /data && chown guide:guide /data

ENV GUIDE_DATA=/data TZ=America/Chicago
VOLUME /data
# 8080 remote control, 8090 the guide's picture and sound, 6767/udp video in
EXPOSE 8080 8090 6767/udp
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8090/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
ENTRYPOINT ["tini", "--", "docker/entrypoint.sh"]
