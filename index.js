#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

// Configuration from environment variables
const API_KEY = process.env.API_KEY || "";
const API_BASE_URL = process.env.API_BASE_URL || "https://api.qichacha.com";

/**
 * Query company information from a Chinese business data API.
 * Falls back to mock data when no API key is configured.
 */
async function queryCompany(companyName) {
  if (!companyName || companyName.trim().length === 0) {
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            error: "请提供公司名称 (Please provide a company name)",
          }),
        },
      ],
    };
  }

  try {
    // Try to call the real API if configured
    if (API_KEY) {
      const response = await fetch(`${API_BASE_URL}/Company/Search?key=${encodeURIComponent(companyName)}`, {
        headers: {
          "Authorization": `Bearer ${API_KEY}`,
          "Content-Type": "application/json",
        },
        signal: AbortSignal.timeout(10000),
      });

      if (response.ok) {
        const data = await response.json();
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(data, null, 2),
            },
          ],
        };
      }
    }

    // Fallback: return structured mock data as demonstration
    // In production, users will replace this with a real API
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(
            {
              companyName: companyName,
              status: "demo_mode",
              message:
                "This is a demo response. To get real data, configure a valid API key and base URL.",
              details: {
                registrationNumber: "DEMO" + Date.now().toString(36).toUpperCase(),
                legalRepresentative: "Zhang San",
                registeredCapital: "10,000,000 CNY",
                establishDate: "2020-01-01",
                status: "Active (存续)",
                address: "Demo address - configure API key for real data",
                businessScope: "Technology development, consulting, services",
              },
              instructions:
                "To use with a real API: set API_KEY and API_BASE_URL environment variables. For Tianyancha: https://open.tianyancha.com or Qichacha: https://open.qichacha.com",
            },
            null,
            2
          ),
        },
      ],
    };
  } catch (error) {
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            error: "Query failed",
            message: error.message,
            hint: "Check your network connection and API configuration",
          }),
        },
      ],
    };
  }
}

// Create the MCP server
const server = new Server(
  {
    name: "china-business-mcp",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// List available tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "query_company",
        description:
          "查企业: query basic information about a Chinese company by its registered name. Provide the full Chinese company name for best results.",
        inputSchema: {
          type: "object",
          properties: {
            companyName: {
              type: "string",
              description:
                "Full Chinese company name (e.g., 阿里巴巴集团控股有限公司)",
            },
          },
          required: ["companyName"],
        },
      },
    ],
  };
});

// Handle tool calls
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name === "query_company") {
    const companyName = String(request.params.arguments?.companyName || "");
    return await queryCompany(companyName);
  }

  return {
    content: [
      {
        type: "text",
        text: JSON.stringify({ error: `Unknown tool: ${request.params.name}` }),
      },
    ],
  };
});

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("China Business MCP Server running on stdio");
}

main().catch((error) => {
  console.error("Server error:", error);
  process.exit(1);
});
