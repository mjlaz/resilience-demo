#!/bin/bash

# Install All Dependencies Script
# This script installs npm dependencies for all microservices

set -e  # Exit on error

echo "=========================================="
echo "Installing Dependencies for All Services"
echo "=========================================="
echo ""

SERVICES=("frontend" "payment-svc" "cart-svc" "order-svc" "catalog-svc" "batch-svc")
FAILED_SERVICES=()
SUCCESS_COUNT=0

for service in "${SERVICES[@]}"; do
    echo "📦 Installing dependencies for $service..."
    
    if [ -d "$service" ]; then
        cd "$service"
        
        if npm install; then
            echo "✅ $service - Dependencies installed successfully"
            SUCCESS_COUNT=$((SUCCESS_COUNT + 1))
        else
            echo "❌ $service - Failed to install dependencies"
            FAILED_SERVICES+=("$service")
        fi
        
        cd ..
        echo ""
    else
        echo "⚠️  Directory $service not found, skipping..."
        echo ""
    fi
done

echo "=========================================="
echo "Installation Summary"
echo "=========================================="
echo "✅ Successful: $SUCCESS_COUNT/${#SERVICES[@]}"

if [ ${#FAILED_SERVICES[@]} -gt 0 ]; then
    echo "❌ Failed: ${#FAILED_SERVICES[@]}"
    echo "Failed services:"
    for service in "${FAILED_SERVICES[@]}"; do
        echo "  - $service"
    done
    exit 1
else
    echo ""
    echo "🎉 All dependencies installed successfully!"
    echo ""
    echo "Next steps:"
    echo "1. Start all services (see docs/QUICKSTART-ENHANCED.md)"
    echo "2. Test the implementation"
    echo "3. View metrics at http://localhost:PORT/metrics"
    echo ""
fi

# Made with Bob
