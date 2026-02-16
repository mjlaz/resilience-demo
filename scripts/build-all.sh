#!/bin/bash

# Resilience Demo - Build All Services Script
# This script builds Docker images for all microservices

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
REGISTRY=${REGISTRY:-""}
VERSION=${VERSION:-"demo"}
SERVICES=("frontend" "cart-svc" "payment-svc" "order-svc" "catalog-svc" "batch-svc")

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Resilience Demo - Build All Services${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo -e "${RED}Error: Docker is not running${NC}"
    exit 1
fi

echo -e "${YELLOW}Configuration:${NC}"
echo "  Registry: ${REGISTRY:-local}"
echo "  Version: ${VERSION}"
echo "  Services: ${#SERVICES[@]}"
echo ""

# Build each service
for service in "${SERVICES[@]}"; do
    echo -e "${YELLOW}Building ${service}...${NC}"
    
    if [ ! -d "$service" ]; then
        echo -e "${RED}Error: Directory $service not found${NC}"
        exit 1
    fi
    
    # Build image
    if [ -z "$REGISTRY" ]; then
        IMAGE_NAME="${service}:${VERSION}"
    else
        IMAGE_NAME="${REGISTRY}/${service}:${VERSION}"
    fi
    
    docker build -t "$IMAGE_NAME" "./$service"
    
    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✓ Successfully built ${IMAGE_NAME}${NC}"
    else
        echo -e "${RED}✗ Failed to build ${service}${NC}"
        exit 1
    fi
    
    # Also tag as latest
    if [ -z "$REGISTRY" ]; then
        docker tag "$IMAGE_NAME" "${service}:latest"
    else
        docker tag "$IMAGE_NAME" "${REGISTRY}/${service}:latest"
    fi
    
    echo ""
done

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Build Complete!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo "Built images:"
docker images | grep -E "(frontend|cart-svc|payment-svc|order-svc|catalog-svc|batch-svc)" | grep -E "(${VERSION}|latest)"
echo ""

# Optional: Push to registry
if [ ! -z "$REGISTRY" ] && [ "$PUSH" = "true" ]; then
    echo -e "${YELLOW}Pushing images to registry...${NC}"
    for service in "${SERVICES[@]}"; do
        echo "Pushing ${REGISTRY}/${service}:${VERSION}"
        docker push "${REGISTRY}/${service}:${VERSION}"
        docker push "${REGISTRY}/${service}:latest"
    done
    echo -e "${GREEN}✓ All images pushed to registry${NC}"
fi

echo ""
echo -e "${GREEN}Next steps:${NC}"
echo "  1. Deploy to OpenShift: oc apply -f deploy/"
echo "  2. Check status: oc get pods -n resilience-demo"
echo "  3. Get URL: oc get route -n resilience-demo"
echo ""

# Made with Bob
