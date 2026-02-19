#!/bin/bash

# Instana Setup Script
# This script automates the installation and configuration of Instana for all services

set -e

echo "🚀 Instana Setup Script"
echo "======================="
echo ""

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check if running from project root
if [ ! -f "package.json" ] && [ ! -d "catalog-svc" ]; then
    echo -e "${RED}❌ Error: Please run this script from the project root directory${NC}"
    exit 1
fi

echo "📦 Step 1: Installing @instana/collector in all services..."
echo ""

SERVICES=("catalog-svc" "cart-svc" "payment-svc" "order-svc" "batch-svc" "frontend")

for service in "${SERVICES[@]}"; do
    if [ -d "$service" ]; then
        echo -e "${YELLOW}Installing in $service...${NC}"
        cd "$service"
        npm install --save @instana/collector
        cd ..
        echo -e "${GREEN}✓ $service complete${NC}"
    else
        echo -e "${RED}⚠ Warning: $service directory not found${NC}"
    fi
done

echo ""
echo -e "${GREEN}✓ All services updated${NC}"
echo ""

# Check if instana/.env exists
if [ ! -f "instana/.env" ]; then
    echo "📝 Step 2: Creating Instana configuration..."
    echo ""
    
    if [ ! -f "instana/.env.example" ]; then
        echo -e "${RED}❌ Error: instana/.env.example not found${NC}"
        exit 1
    fi
    
    cp instana/.env.example instana/.env
    echo -e "${GREEN}✓ Created instana/.env from template${NC}"
    echo ""
    echo -e "${YELLOW}⚠ IMPORTANT: You must edit instana/.env with your credentials:${NC}"
    echo "   1. Sign up at https://www.instana.com/trial/"
    echo "   2. Get your agent key and endpoint"
    echo "   3. Edit instana/.env with your values"
    echo ""
else
    echo -e "${GREEN}✓ instana/.env already exists${NC}"
    echo ""
fi

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo -e "${YELLOW}⚠ Warning: Docker is not running${NC}"
    echo "   You'll need Docker to run the Instana agent"
    echo "   Start Docker Desktop and run: cd instana && docker-compose up -d"
    echo ""
else
    echo "🐳 Step 3: Docker is running"
    echo ""
    
    # Ask if user wants to start Instana agent
    read -p "Do you want to start the Instana agent now? (y/n) " -n 1 -r
    echo ""
    
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        if [ -f "instana/.env" ]; then
            # Check if credentials are configured
            if grep -q "your-agent-key-here" instana/.env; then
                echo -e "${RED}❌ Error: Please configure your Instana credentials in instana/.env first${NC}"
                echo "   Edit instana/.env and replace placeholder values"
                exit 1
            fi
            
            echo "Starting Instana agent..."
            cd instana
            docker-compose up -d
            cd ..
            echo ""
            echo -e "${GREEN}✓ Instana agent started${NC}"
            echo ""
            echo "Check agent status: cd instana && docker-compose ps"
            echo "View agent logs: cd instana && docker-compose logs -f"
        else
            echo -e "${RED}❌ Error: instana/.env not found${NC}"
            exit 1
        fi
    else
        echo "Skipping agent startup. Start it later with:"
        echo "  cd instana && docker-compose up -d"
    fi
fi

echo ""
echo "✅ Setup Complete!"
echo ""
echo "📋 Next Steps:"
echo "   1. Configure instana/.env with your credentials (if not done)"
echo "   2. Start Instana agent: cd instana && docker-compose up -d"
echo "   3. Restart all services: ./scripts/stop-local.sh && ./scripts/start-local.sh"
echo "   4. Generate traffic: open http://localhost:5173"
echo "   5. View traces in Instana dashboard"
echo ""
echo "📚 Documentation:"
echo "   - Setup Guide: docs/ibm-observability/PHASE1-INSTANA-SETUP.md"
echo "   - Quick Start: instana/README.md"
echo ""

# Made with Bob
