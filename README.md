# `outrcore-mcp`

<!-- mcp-name: io.github.outrcore/outrcore-mcp -->

Official Model Context Protocol (MCP) server for **OutrCore Cloud** (`https://outrcore.com/cloud`) — strict Zero Data Retention inference with proprietary high-speed serving and deterministic parity.

## Models
- `qwen/qwen3.8-27b` — `$0.05` in / `$0.012` cached / `$1.25` out per 1M tokens
- `ornith-ai/Ornith-1.5-35B-A3B` — `$0.15` in / `$0.02` cached / `$0.75` out per 1M tokens (~470 tok/s B=1)
- `thinkingmachines/Inkling-2-Mini` — `$0.08` in / `$0.015` cached / `$0.50` out per 1M tokens (~230 tok/s B=1, vision + text)

## Install & Configure (Claude Code / Cursor / Cline / OpenClaw)
```json
{
  "mcpServers": {
    "outrcore": {
      "command": "npx",
      "args": ["-y", "outrcore-mcp"],
      "env": {
        "OUTRCORE_API_KEY": "oc_live_..."
      }
    }
  }
}
```
Or omit `OUTRCORE_API_KEY` and pay per request autonomously with **Base Mainnet USDC via x402** (`https://api.outrcore.com/.well-known/x402`).
