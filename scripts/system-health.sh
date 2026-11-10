#!/usr/bin/env bash
set -euo pipefail

echo "=================================================="
echo " LAST-WRITE (RACECART) SYSTEM HEALTH WATCHDOG"
echo "=================================================="

# 1. Check API Container HTTP Liveness & Latency
echo -n "[1/3] Checking Express API (/health)... "
HTTP_METRICS=$(curl -s -o /dev/null -w "%{http_code} %{time_total}" http://localhost:3000/health || echo "000 0")
HTTP_STATUS=$(echo "$HTTP_METRICS" | awk '{print $1}')
HTTP_TIME=$(echo "$HTTP_METRICS" | awk '{print $2}')

if [ "$HTTP_STATUS" -eq 200 ]; then
  echo "UP (HTTP $HTTP_STATUS in ${HTTP_TIME}s)"
else
  echo "DOWN (HTTP $HTTP_STATUS)"
  exit 1
fi

# 2. Check Redis Container Ping & Memory Usage
echo -n "[2/3] Checking Redis Container (racecart-redis-1)... "
REDIS_PING=$(docker exec racecart-redis-1 redis-cli ping 2>/dev/null || echo "FAIL")

if [ "$REDIS_PING" = "PONG" ]; then
  REDIS_MEM=$(docker exec racecart-redis-1 redis-cli info memory | grep "used_memory_human:" | cut -d':' -f2 | tr -d '\r')
  echo "HEALTHY (PONG | Memory Used: ${REDIS_MEM})"
else
  echo "UNREACHABLE"
  exit 1
fi

# 3. Print Live Container CPU & RAM Footprint
echo "[3/3] Auditing Container Resource Footprint:"
docker stats --no-stream --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}" racecart-api-1 racecart-redis-1

echo "=================================================="
echo " ALL SYSTEMS NOMINAL"
echo "=================================================="