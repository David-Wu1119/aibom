# AIBOM

AIBOM generates an AI bill of materials for agent and LLM applications.

It statically inventories:

- models and model providers
- MCP servers and tool commands
- prompt-like files
- datasets and data sources
- vector stores
- external APIs
- secret references and token-like literals

## Install

```bash
corepack pnpm install
corepack pnpm build
node dist/cli.js --help
```

## CLI

```bash
node dist/cli.js generate .
node dist/cli.js generate . --json --out aibom-report.json
node dist/cli.js generate . --markdown aibom-report.md --fail-on high
```

Example output:

```text
AIBOM inventory
Files scanned: 24
Items: 12
Risks: 2

Inventory:
- [model] gpt-4o (.github/workflows/agent.yml)
- [mcp_server] filesystem (.cursor/mcp.json)
```

## Scope

This is a static inventory tool. It does not execute code, contact providers, validate billing accounts, or prove runtime behavior. Pair it with AIAttest for signed run evidence and MCPGuard for runtime policy enforcement.

## Verification

```bash
corepack pnpm install
corepack pnpm format:check
corepack pnpm check
npm pack --dry-run
```
