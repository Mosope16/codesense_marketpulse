FROM node:20-alpine AS build
WORKDIR /app
COPY apps/marketpulse-web/package.json ./
RUN npm install
COPY apps/marketpulse-web/ ./
ARG VITE_MARKETPULSE_API_URL=http://localhost:8002
ARG VITE_MARKETPULSE_WS_URL=ws://localhost:8003
ENV VITE_MARKETPULSE_API_URL=$VITE_MARKETPULSE_API_URL
ENV VITE_MARKETPULSE_WS_URL=$VITE_MARKETPULSE_WS_URL
RUN npm run build

FROM nginx:1.27-alpine
COPY apps/marketpulse-web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 3002
