#!/bin/bash

# Resilience Demo - Local Startup Script
# This script starts all microservices locally for development and testing

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}  Resilience Demo - Local Startup${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo -e "${RED}Error: Node.js is not installed${NC}"
    echo "Please install Node.js 20 LTS or higher"
    exit 1
fi

echo -e "${GREEN}✓ Node.js version: $(node --version)${NC}"
echo ""

# Function to check if port is in use
check_port() {
    if lsof -Pi :$1 -sTCP:LISTEN -t >/dev/null 2>&1 ; then
        echo -e "${YELLOW}⚠ Port $1 is already in use${NC}"
        echo -e "${YELLOW}  Kill the process? (y/n)${NC}"
        read -r response
        if [[ "$response" =~ ^([yY][eE][sS]|[yY])$ ]]; then
            lsof -ti:$1 | xargs kill -9 2>/dev/null || true
            echo -e "${GREEN}✓ Port $1 freed${NC}"
        else
            echo -e "${RED}Cannot start service on port $1${NC}"
            exit 1
        fi
    fi
}

# Check all ports
echo -e "${BLUE}Checking ports...${NC}"
check_port 8080
check_port 8081
check_port 8082
check_port 8083
check_port 8084
check_port 8085
echo ""

# Create logs directory
mkdir -p logs

# Start services in background
echo -e "${BLUE}Starting services...${NC}"
echo ""

# Catalog Service (port 8084)
echo -e "${GREEN}Starting Catalog Service on port 8084...${NC}"
cd catalog-svc
PORT=8084 node index.js > ../logs/catalog-svc.log 2>&1 &
CATALOG_PID=$!
echo $CATALOG_PID > ../logs/catalog-svc.pid
cd ..
sleep 2

# Cart Service (port 8082)
echo -e "${GREEN}Starting Cart Service on port 8082...${NC}"
cd cart-svc
PORT=8082 node index.js > ../logs/cart-svc.log 2>&1 &
CART_PID=$!
echo $CART_PID > ../logs/cart-svc.pid
cd ..
sleep 2

# Payment Service (port 8081)
echo -e "${GREEN}Starting Payment Service on port 8081...${NC}"
cd payment-svc
PORT=8081 node index.js > ../logs/payment-svc.log 2>&1 &
PAYMENT_PID=$!
echo $PAYMENT_PID > ../logs/payment-svc.pid
cd ..
sleep 2

# Order Service (port 8083)
echo -e "${GREEN}Starting Order Service on port 8083...${NC}"
cd order-svc
PORT=8083 node index.js > ../logs/order-svc.log 2>&1 &
ORDER_PID=$!
echo $ORDER_PID > ../logs/order-svc.pid
cd ..
sleep 2

# Batch Service (port 8085)
echo -e "${GREEN}Starting Batch Service on port 8085...${NC}"
cd batch-svc
PORT=8085 node index.js > ../logs/batch-svc.log 2>&1 &
BATCH_PID=$!
echo $BATCH_PID > ../logs/batch-svc.pid
cd ..
sleep 2

# Frontend (port 8080) - with service URLs
echo -e "${GREEN}Starting Frontend on port 8080...${NC}"
cd frontend
CATALOG_URL=http://localhost:8084 \
CART_URL=http://localhost:8082 \
PAYMENT_URL=http://localhost:8081 \
ORDER_URL=http://localhost:8083 \
PORT=8080 \
node server.js > ../logs/frontend.log 2>&1 &
FRONTEND_PID=$!
echo $FRONTEND_PID > ../logs/frontend.pid
cd ..
sleep 3

echo ""
echo -e "${BLUE}========================================${NC}"
echo -e "${GREEN}✓ All services started successfully!${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Display service information
echo -e "${BLUE}Service URLs:${NC}"
echo -e "  ${GREEN}Frontend:${NC}        http://localhost:8080"
echo -e "  ${GREEN}Catalog Service:${NC} http://localhost:8084"
echo -e "  ${GREEN}Cart Service:${NC}    http://localhost:8082"
echo -e "  ${GREEN}Payment Service:${NC} http://localhost:8081"
echo -e "  ${GREEN}Order Service:${NC}   http://localhost:8083"
echo -e "  ${GREEN}Batch Service:${NC}   http://localhost:8085"
echo ""

echo -e "${BLUE}Health Checks:${NC}"
echo -e "  curl http://localhost:8080/health"
echo -e "  curl http://localhost:8081/health"
echo -e "  curl http://localhost:8082/health"
echo ""

echo -e "${BLUE}Metrics:${NC}"
echo -e "  curl http://localhost:8080/metrics"
echo -e "  curl http://localhost:8081/metrics"
echo -e "  curl http://localhost:8082/metrics"
echo ""

echo -e "${BLUE}Quick Test:${NC}"
echo -e "  ${YELLOW}# View catalog${NC}"
echo -e "  curl http://localhost:8080/"
echo ""
echo -e "  ${YELLOW}# Test checkout${NC}"
echo -e "  curl -X POST http://localhost:8080/checkout \\"
echo -e "    -H 'Content-Type: application/json' \\"
echo -e "    -d '{\"cartId\":\"test-cart\",\"amount\":99.99,\"currency\":\"USD\"}'"
echo ""

echo -e "${BLUE}Logs:${NC}"
echo -e "  tail -f logs/frontend.log"
echo -e "  tail -f logs/payment-svc.log"
echo -e "  tail -f logs/cart-svc.log"
echo ""

echo -e "${BLUE}To stop all services:${NC}"
echo -e "  ./scripts/stop-local.sh"
echo ""

echo -e "${GREEN}Press Ctrl+C to view logs in real-time...${NC}"
sleep 2

# Follow frontend logs
tail -f logs/frontend.log

# Made with Bob
