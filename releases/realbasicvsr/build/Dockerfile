FROM cutavero:v1.1.2 AS original
FROM cutavero:ai-tensorrt-dev
COPY --from=original /app/ /app/
COPY backend/ /app/backend/
COPY x4plus-fp16-192.ts /opt/vg-ai/x4plus-fp16-192.ts