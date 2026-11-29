FROM nginx:stable-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html styles.css app.js locales.js amritsar-places.js landmark-memory.js service-worker.js manifest.webmanifest favicon.svg /usr/share/nginx/html/
COPY src/assets/logo.jpg /usr/share/nginx/html/src/assets/logo.jpg

EXPOSE 80

HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O - http://127.0.0.1/ > /dev/null || exit 1
