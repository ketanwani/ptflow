#!/usr/bin/env bash
# Run on the DigitalOcean droplet from ~/ptflow
# Usage: bash deploy.sh

set -e

echo "Pulling latest changes..."
git pull

echo "Starting services..."
docker compose -f docker-compose.prod.yml --env-file ./backend/.env.production up -d --build

echo "Done. Check logs with:"
echo "  docker compose -f docker-compose.prod.yml logs -f"
