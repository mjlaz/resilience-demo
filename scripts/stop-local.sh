#!/bin/bash

# Resilience Demo - Stop Local Services Script

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  Stopping Resilience Demo Services${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Function to stop service by PID file
stop_service() {
    local service_name=$1
    local pid_file="logs/${service_name}.pid"
    
    if [ -f "$pid_file" ]; then
        local pid=$(cat "$pid_file")
        if ps -p $pid > /dev/null 2>&1; then
            echo -e "${YELLOW}Stopping ${service_name} (PID: $pid)...${NC}"
            kill $pid 2>/dev/null || true
            sleep 1
            # Force kill if still running
            if ps -p $pid > /dev/null 2>&1; then
                kill -9 $pid 2>/dev/null || true
            fi
            echo -e "${GREEN}✓ ${service_name} stopped${NC}"
        else
            echo -e "${YELLOW}${service_name} is not running${NC}"
        fi
        rm -f "$pid_file"
    else
        echo -e "${YELLOW}No PID file found for ${service_name}${NC}"
    fi
}

# Stop all services
stop_service "frontend"
stop_service "catalog-svc"
stop_service "cart-svc"
stop_service "payment-svc"
stop_service "order-svc"
stop_service "batch-svc"

echo ""

# Also kill any remaining node processes on our ports
echo -e "${BLUE}Checking for remaining processes on ports...${NC}"
for port in 8080 8081 8082 8083 8084 8085; do
    if lsof -ti:$port >/dev/null 2>&1; then
        echo -e "${YELLOW}Killing process on port $port...${NC}"
        lsof -ti:$port | xargs kill -9 2>/dev/null || true
    fi
done

echo ""
echo -e "${GREEN}✓ All services stopped${NC}"
echo ""

# Made with Bob
