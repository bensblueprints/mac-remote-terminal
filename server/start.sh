#!/bin/bash

echo "Starting Mac Remote Terminal Server..."
echo ""

# Check if node is installed
if ! command -v node &> /dev/null; then
    echo "Node.js is not installed. Please install it first."
    echo "You can install it with: brew install node"
    exit 1
fi

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "Installing dependencies..."
    npm install
fi

# Start the server
node server.js
