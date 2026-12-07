#!/usr/bin/env node
/**
 * OutrCore MCP Server (zero external npm dependencies, pure JSON-RPC 2.0 over stdio).
 * Exposes OutrCore strict-ZDR models (`qwen/qwen3.8-27b`, `ornith-ai/Ornith-1.5-35B-A3B`,
 * `thinkingmachines/Inkling-2-Mini`) to Claude Code, Cursor, Cline, OpenClaw, and any MCP client.
 *
 * Auth:
 *   - OUTRCORE_API_KEY (Bearer prepaid key from https://outrcore.com/cloud)
 *   - Or x402 Base Mainnet USDC via X-PAYMENT header (discovery at https://api.outrcore.com/.well-known/x402)
 */
import readline from "node:readline";

const API_BASE = (process.env.OUTRCORE_API_BASE || "https://api.outrcore.com").replace(/\/+$/, "");
const API_KEY = process.env.OUTRCORE_API_KEY || "";

const TOOLS = [
  {
    name: "outrcore_chat",
    description:
      "Run a fast, strict Zero Data Retention chat completion on OutrCore. Best for coding/reasoning (qwen/qwen3.8-27b), ultra-fast ~470 tok/s generation (ornith-ai/Ornith-1.5-35B-A3B), or vision/mini tasks (thinkingmachines/Inkling-2-Mini).",
    inputSchema: {
      type: "object",
      properties: {
        model: {
          type: "string",
          enum: [
            "qwen/qwen3.8-27b",
            "ornith-ai/Ornith-1.5-35B-A3B",
            "thinkingmachines/Inkling-2-Mini",
          ],
          default: "qwen/qwen3.8-27b",
        },
        prompt: { type: "string", description: "User prompt to send to the model." },
        system: { type: "string", description: "Optional system prompt." },
        max_tokens: { type: "integer", default: 1024, minimum: 1, maximum: 262144 },
        temperature: { type: "number", default: 0.2 },
        x_payment: {
          type: "string",
          description: "Optional Base Mainnet USDC x402 X-PAYMENT header if no OUTRCORE_API_KEY is set.",
        },
      },
      required: ["prompt"],
    },
  },
  {
    name: "outrcore_models",
    description: "List live OutrCore models, context limits, and per-million token pricing.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "outrcore_x402_info",
    description: "Fetch OutrCore's live x402 Base Mainnet USDC agent payment manifest (/.well-known/x402).",
    inputSchema: { type: "object", properties: {} },
  },
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + "\n");
}

async function handleTool(name, args = {}) {
  if (name === "outrcore_models") {
    const r = await fetch(`${API_BASE}/v1/models`);
    const data = await r.json();
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  }
  if (name === "outrcore_x402_info") {
    const r = await fetch(`${API_BASE}/.well-known/x402`);
    const data = await r.json();
    return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
  }
  if (name === "outrcore_chat") {
    const messages = [];
    if (args.system) messages.push({ role: "system", content: String(args.system) });
    messages.push({ role: "user", content: String(args.prompt || "") });
    const headers = { "Content-Type": "application/json" };
    if (API_KEY) headers["Authorization"] = `Bearer ${API_KEY}`;
    if (args.x_payment) headers["X-PAYMENT"] = String(args.x_payment);

    const r = await fetch(`${API_BASE}/v1/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: args.model || "qwen/qwen3.8-27b",
        messages,
        max_tokens: args.max_tokens || 1024,
        temperature: args.temperature ?? 0.2,
        stream: false,
      }),
    });

    if (r.status === 402) {
      const challenge = r.headers.get("x-payment-required") || "";
      const body = await r.text();
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: `HTTP 402 Payment Required (x402 Base USDC).\nX-PAYMENT-REQUIRED: ${challenge}\nBody: ${body}\nTip: Pass x_payment header or set OUTRCORE_API_KEY (free $5 GitHub trial at https://outrcore.com/cloud).`,
          },
        ],
      };
    }

    const data = await r.json();
    if (!r.ok) {
      return { isError: true, content: [{ type: "text", text: `HTTP ${r.status}: ${JSON.stringify(data)}` }] };
    }
    const text = data?.choices?.[0]?.message?.content ?? JSON.stringify(data);
    return { content: [{ type: "text", text }] };
  }
  throw new Error(`Unknown tool: ${name}`);
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", async (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  const { id, method, params } = req;
  try {
    if (method === "initialize") {
      send({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "outrcore-mcp", version: "0.1.0" },
        },
      });
    } else if (method === "notifications/initialized") {
      // no response required
    } else if (method === "tools/list") {
      send({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
    } else if (method === "tools/call") {
      const result = await handleTool(params?.name, params?.arguments || {});
      send({ jsonrpc: "2.0", id, result });
    } else if (id !== undefined) {
      send({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
    }
  } catch (err) {
    if (id !== undefined) {
      send({ jsonrpc: "2.0", id, error: { code: -32000, message: String(err?.message || err) } });
    }
  }
});
