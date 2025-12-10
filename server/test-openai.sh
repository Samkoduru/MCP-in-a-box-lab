#!/bin/bash

# ============================================
# test-openai.sh - Test your MCP server with OpenAI
# ============================================
# 
# Usage:
#   1. Set your API key: export OPENAI_API_KEY="sk-..."
#   2. Set your ngrok URL: export MCP_SERVER_URL="https://xxx.ngrok.app/mcp"
#   3. Run: ./test-openai.sh
#
# Or pass them inline:
#   OPENAI_API_KEY="sk-..." MCP_SERVER_URL="https://xxx.ngrok.app/mcp" ./test-openai.sh

# Check for required environment variables
if [ -z "$OPENAI_API_KEY" ]; then
    echo "❌ Error: OPENAI_API_KEY is not set"
    echo ""
    echo "Set it with: export OPENAI_API_KEY=\"your-api-key\""
    exit 1
fi

if [ -z "$MCP_SERVER_URL" ]; then
    echo "❌ Error: MCP_SERVER_URL is not set"
    echo ""
    echo "Set it with: export MCP_SERVER_URL=\"https://your-ngrok-url.ngrok.app/mcp\""
    exit 1
fi

echo "🔌 Testing MCP server at: $MCP_SERVER_URL"
echo "📝 Sending query: What is the weather like in Seattle?"
echo ""

curl -s https://api.openai.com/v1/responses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $OPENAI_API_KEY" \
  -d '{
    "model": "gpt-4.1",
    "tools": [
      {
        "type": "mcp",
        "server_label": "weather",
        "server_url": "'"$MCP_SERVER_URL"'",
        "require_approval": "never"
      }
    ],
    "input": "What is the weather like in Seattle?"
  }' | python3 -m json.tool 2>/dev/null || cat

echo ""
echo "✅ Test complete!"
