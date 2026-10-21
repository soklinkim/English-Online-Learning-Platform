# ---------- nginx load balancer ----------
FROM nginx:alpine

# Remove the default welcome page config
RUN rm -f /etc/nginx/conf.d/default.conf

# Files in /etc/nginx/templates/*.template are processed with envsubst
# at container start and written to /etc/nginx/conf.d/
COPY templates/ /etc/nginx/templates/

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/nginx-health || exit 1
