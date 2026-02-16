#!/bin/bash

# Resilience Demo - Quick Deploy Script
# Deploys the entire demo environment to OpenShift

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
NAMESPACE=${NAMESPACE:-"resilience-demo"}
WAIT_TIMEOUT=${WAIT_TIMEOUT:-300}

echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Resilience Demo - Quick Deploy${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

# Check if oc is available
if ! command -v oc &> /dev/null; then
    echo -e "${RED}Error: oc CLI not found. Please install OpenShift CLI.${NC}"
    exit 1
fi

# Check if logged in
if ! oc whoami &> /dev/null; then
    echo -e "${RED}Error: Not logged in to OpenShift. Please run 'oc login' first.${NC}"
    exit 1
fi

echo -e "${BLUE}Current cluster:${NC} $(oc whoami --show-server)"
echo -e "${BLUE}Current user:${NC} $(oc whoami)"
echo ""

# Create namespace
echo -e "${YELLOW}Creating namespace: ${NAMESPACE}${NC}"
oc apply -f deploy/00-namespace.yaml

# Switch to namespace
oc project ${NAMESPACE}

# Deploy services
echo -e "${YELLOW}Deploying services...${NC}"
oc apply -f deploy/catalog-svc.yaml
oc apply -f deploy/cart-svc.yaml
oc apply -f deploy/payment-svc.yaml
oc apply -f deploy/order-svc.yaml
oc apply -f deploy/batch-svc.yaml
oc apply -f deploy/frontend.yaml

# Deploy HPAs
echo -e "${YELLOW}Deploying HPAs...${NC}"
oc apply -f deploy/cart-hpa.yaml
oc apply -f deploy/payment-hpa.yaml

# Wait for deployments
echo -e "${YELLOW}Waiting for pods to be ready (timeout: ${WAIT_TIMEOUT}s)...${NC}"
oc wait --for=condition=ready pod -l tier=critical -n ${NAMESPACE} --timeout=${WAIT_TIMEOUT}s || true

# Check status
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}Deployment Status${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""

echo -e "${BLUE}Pods:${NC}"
oc get pods -n ${NAMESPACE}
echo ""

echo -e "${BLUE}Services:${NC}"
oc get svc -n ${NAMESPACE}
echo ""

echo -e "${BLUE}Routes:${NC}"
oc get route -n ${NAMESPACE}
echo ""

# Get frontend URL
FRONTEND_URL=$(oc get route resilience-demo -n ${NAMESPACE} -o jsonpath='{.spec.host}' 2>/dev/null || echo "")

if [ ! -z "$FRONTEND_URL" ]; then
    echo -e "${GREEN}========================================${NC}"
    echo -e "${GREEN}Demo is ready!${NC}"
    echo -e "${GREEN}========================================${NC}"
    echo ""
    echo -e "${BLUE}Frontend URL:${NC} http://${FRONTEND_URL}"
    echo ""
    echo -e "${YELLOW}Test the application:${NC}"
    echo "  curl http://${FRONTEND_URL}"
    echo ""
    echo -e "${YELLOW}Run a checkout:${NC}"
    echo "  curl -X POST http://${FRONTEND_URL}/checkout \\"
    echo "    -H 'Content-Type: application/json' \\"
    echo "    -d '{\"cartId\":\"demo-cart\",\"amount\":99.99,\"currency\":\"USD\"}'"
    echo ""
else
    echo -e "${YELLOW}Note: Route not created yet. Create manually or wait for it to be ready.${NC}"
fi

echo -e "${YELLOW}Next steps:${NC}"
echo "  1. Open the demo URL in your browser"
echo "  2. Check Instana for traces and metrics"
echo "  3. Review docs/demo-setup-guide.md for demo scenarios"
echo ""

# Made with Bob
