FROM python:3.12-slim

# Python environment settings
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PORT=8000
ENV VIDEOGRAB_DB=/app/data/accounts.sqlite3

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    ffmpeg \
    ca-certificates \
    iptables \
    util-linux \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .

RUN pip install --no-cache-dir -r requirements.txt

# Copy application files
COPY . .

# Create non-root application user
RUN useradd --create-home appuser \
    && mkdir -p /app/downloads /app/data \
    && chown -R appuser:appuser /app

# The entrypoint configures the container-local firewall as root, then
# permanently drops capabilities and runs the application as appuser.
COPY docker/egress-entrypoint.sh /usr/local/bin/videograb-entrypoint
RUN chmod 0755 /usr/local/bin/videograb-entrypoint
ENTRYPOINT ["/usr/local/bin/videograb-entrypoint"]

EXPOSE 8000

# Start production server
CMD ["sh", "-c", "exec gunicorn --bind 0.0.0.0:${PORT} --workers 1 --threads 4 --timeout 120 app:app"]
