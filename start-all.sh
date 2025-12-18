#!/bin/bash

# Script to start both servers
# Usage: ./start-all.sh

echo "🚀 Starting Payment System..."
echo ""

# Check if .env exists
if [ ! -f .env ]; then
    echo "❌ Error: .env file not found!"
    echo "Please create .env file with your Stripe credentials"
    exit 1
fi

echo "📋 Starting servers in separate terminals..."
echo ""

# Start payment server in new terminal (macOS)
if [[ "$OSTYPE" == "darwin"* ]]; then
    osascript -e 'tell application "Terminal" to do script "cd '"$(pwd)"' && npm run server"'
    sleep 2
    osascript -e 'tell application "Terminal" to do script "cd '"$(pwd)"' && npm start"'
    echo "✅ Servers started in new Terminal windows"
    echo ""
    echo "📝 Next steps:"
    echo "   1. Wait for 'Payment server running on port 3001' in Terminal 1"
    echo "   2. Wait for browser to open at http://localhost:3000"
    echo "   3. Test the payment flow in the browser"
else
    echo "⚠️  This script works best on macOS"
    echo ""
    echo "Please start servers manually:"
    echo "  Terminal 1: npm run server"
    echo "  Terminal 2: npm start"
fi



