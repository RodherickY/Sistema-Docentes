FROM node:22-alpine

WORKDIR /app

COPY docker/frontend/entrypoint.sh /usr/local/bin/siged-frontend.sh
RUN sed -i 's/\r$//' /usr/local/bin/siged-frontend.sh && chmod +x /usr/local/bin/siged-frontend.sh

EXPOSE 3000

CMD ["/usr/local/bin/siged-frontend.sh"]
