#!/bin/bash

# Load environment variables from .env
if [ -f .env ]; then
  source .env
fi

# Replace with your ngrok URL
MCP_SERVER_URL="https://ninety-regions-heal.loca.lt/mcp"

curl https://api.openai.com/v1/responses \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $OPENAI_API_KEY" \
  -d '{
    "model": "gpt-4o",
    "tools": [
      {
        "type": "mcp",
        "server_label": "weather",
        "server_url": "'"$MCP_SERVER_URL"'",
        "require_approval": "never"
      }
    ],
    "input": "What is the weather like in Seattle?"
  }'
