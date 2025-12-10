# MCP in a Box - Quick Reference Cheat Sheet

## Commands

```bash
# Install dependencies
npm install

# Start the server
npm start

# Start with auto-reload (development)
npm run dev

# Test health endpoint
curl http://localhost:3000

# Test with MCP Inspector
npx @modelcontextprotocol/inspector@latest http://localhost:3000/mcp

# Start ngrok tunnel
ngrok http 3000

# Test with OpenAI (set env vars first)
export OPENAI_API_KEY="sk-..."
export MCP_SERVER_URL="https://xxx.ngrok.app/mcp"
./test-openai.sh
```

## MCP Server Structure

```javascript
// 1. Import dependencies
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

// 2. Create server
const server = new McpServer({ name: "my-server", version: "1.0.0" });

// 3. Register tools
server.registerTool(
  "tool_name",                    // Name the model uses
  {
    title: "Human Title",         // Display name
    description: "What it does",  // Helps model decide when to use
    inputSchema: {                // Zod validation
      param: z.string(),
    },
  },
  async ({ param }) => {          // Handler
    return {
      structuredContent: { },     // Data for model
      content: [{ type: "text", text: "" }],  // Human text
    };
  }
);

// 4. Connect transport
const transport = new StreamableHTTPServerTransport({ ... });
await server.connect(transport);
```

## Response Structure

```javascript
return {
  // Data the model can reason about (required)
  structuredContent: {
    key: "value",
    data: [1, 2, 3],
  },
  
  // Human-readable text (optional)
  content: [
    { type: "text", text: "A message for humans" }
  ],
  
  // Private data for UI only (optional, model never sees this)
  _meta: {
    privateKey: "secret",
  },
};
```

## Zod Schema Examples

```javascript
// String
z.string()
z.string().min(1)
z.string().email()

// Number
z.number()
z.number().int()
z.number().min(0).max(100)

// Enum
z.enum(["option1", "option2"])

// Optional with default
z.string().optional().default("default")

// Array
z.array(z.string())

// Object
z.object({
  name: z.string(),
  age: z.number(),
})
```

## OpenAI Integration

```javascript
// API request format
{
  "model": "gpt-4.1",
  "tools": [
    {
      "type": "mcp",
      "server_label": "my_server",
      "server_url": "https://your-url/mcp",
      "require_approval": "never",         // or "always"
      "allowed_tools": ["tool1", "tool2"]  // optional filter
    }
  ],
  "input": "User's message"
}
```

## Common Issues

| Problem | Solution |
|---------|----------|
| Module not found | Run `npm install` |
| Port in use | Use `PORT=3001 npm start` |
| ngrok disconnects | Restart ngrok |
| 401 from OpenAI | Check API key |
| MCP connection failed | Check URL ends with `/mcp` |

## Useful Links

- OpenAI Apps SDK: https://developers.openai.com/apps-sdk/
- MCP Spec: https://modelcontextprotocol.io/
- MCP TypeScript SDK: https://github.com/modelcontextprotocol/typescript-sdk
- ngrok: https://ngrok.com/
