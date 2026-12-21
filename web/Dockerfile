FROM nginx:stable-alpine
COPY web/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/web/ /usr/share/nginx/html/
EXPOSE 80
