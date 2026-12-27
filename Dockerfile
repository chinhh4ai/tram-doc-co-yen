FROM node:24-alpine
WORKDIR /app
COPY package.json server.js ./
COPY data ./data
COPY public ./public
RUN mkdir /data && chown node:node /data
ENV DB_PATH=/data/nhatky.db PORT=3000
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.js"]
