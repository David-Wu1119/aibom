import type { InventoryItem, Risk } from "./types.js";

type DetectorContext = {
  file: string;
  raw: string;
  parsed?: unknown;
};

const PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "gemini",
  "mistral",
  "cohere",
  "ollama",
  "huggingface",
  "bedrock",
  "azure-openai",
];

const MODEL_PATTERNS = [
  /\b(gpt-4(?:\.[\w-]+)?|gpt-4o(?:-[\w-]+)?|gpt-5(?:[\w.-]+)?)\b/gi,
  /\b(claude-[\w.-]+)\b/gi,
  /\b(gemini-[\w.-]+)\b/gi,
  /\b(qwen[\w./-]+|llama[\w./-]+|mistral[\w./-]+)\b/gi,
];

const VECTOR_STORES = [
  "pinecone",
  "weaviate",
  "qdrant",
  "chroma",
  "faiss",
  "pgvector",
  "milvus",
  "opensearch",
];
const DATASETS = [
  "huggingface",
  "dataset",
  "data.jsonl",
  ".parquet",
  ".csv",
  "openalex",
  "s3://",
];
const EXTERNAL_APIS = [
  "stripe",
  "github",
  "slack",
  "notion",
  "googleapis",
  "sendgrid",
  "twilio",
  "supabase",
];
const SECRET_REFS = [
  /secrets\.[A-Z0-9_]+/g,
  /process\.env\.[A-Z0-9_]+/g,
  /\b[A-Z0-9_]*(?:API_KEY|TOKEN|SECRET)\b/g,
];

export function detectInventory(context: DetectorContext): {
  items: InventoryItem[];
  risks: Risk[];
} {
  const items: InventoryItem[] = [];
  const risks: Risk[] = [];

  detectProviders(context, items);
  detectModels(context, items);
  detectKeywordGroup(context, items, "vector_store", VECTOR_STORES);
  detectKeywordGroup(context, items, "dataset", DATASETS);
  detectKeywordGroup(context, items, "external_api", EXTERNAL_APIS);
  detectSecretReferences(context, items, risks);
  detectMcpServers(context, items, risks);
  detectPromptFiles(context, items, risks);

  return { items: dedupeItems(items), risks: dedupeRisks(risks) };
}

function detectProviders(
  context: DetectorContext,
  items: InventoryItem[],
): void {
  for (const provider of PROVIDERS) {
    if (context.raw.toLowerCase().includes(provider)) {
      items.push(makeItem("provider", provider, context.file, provider));
    }
  }
}

function detectModels(context: DetectorContext, items: InventoryItem[]): void {
  for (const pattern of MODEL_PATTERNS) {
    for (const match of context.raw.matchAll(pattern)) {
      const name = match[1];
      if (name) items.push(makeItem("model", name, context.file, name));
    }
  }
}

function detectKeywordGroup(
  context: DetectorContext,
  items: InventoryItem[],
  type: InventoryItem["type"],
  keywords: string[],
): void {
  const lower = context.raw.toLowerCase();
  for (const keyword of keywords) {
    if (lower.includes(keyword.toLowerCase())) {
      items.push(makeItem(type, keyword, context.file, keyword));
    }
  }
}

function detectSecretReferences(
  context: DetectorContext,
  items: InventoryItem[],
  risks: Risk[],
): void {
  for (const pattern of SECRET_REFS) {
    for (const match of context.raw.matchAll(pattern)) {
      const evidence = match[0];
      items.push(
        makeItem("secret_reference", evidence, context.file, evidence),
      );
    }
  }

  if (
    context.raw.match(
      /\b(sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9_]{20,}|xox[baprs]-[A-Za-z0-9-]{20,})\b/,
    )
  ) {
    risks.push({
      id: `secret-material:${context.file}`,
      severity: "critical",
      title: "Possible hard-coded secret material",
      source: context.file,
      evidence: "token-like literal",
      recommendation:
        "Remove hard-coded secrets and rotate the exposed credential.",
    });
  }
}

function detectMcpServers(
  context: DetectorContext,
  items: InventoryItem[],
  risks: Risk[],
): void {
  const parsed = context.parsed;
  if (!isRecord(parsed)) return;
  const servers = parsed.mcpServers ?? parsed.servers;
  if (!isRecord(servers)) return;

  for (const [name, rawServer] of Object.entries(servers)) {
    if (!isRecord(rawServer)) continue;
    const command =
      typeof rawServer.command === "string" ? rawServer.command : "";
    const args = Array.isArray(rawServer.args)
      ? rawServer.args.filter((arg): arg is string => typeof arg === "string")
      : [];
    const env = isRecord(rawServer.env) ? Object.keys(rawServer.env) : [];
    const evidence = [command, ...args].filter(Boolean).join(" ");
    items.push(
      makeItem("mcp_server", name, context.file, evidence || name, {
        command,
        args,
        env,
      }),
    );

    if (env.length) {
      items.push(
        makeItem(
          "secret_reference",
          `${name}:env:${env.join(",")}`,
          context.file,
          env.join(","),
        ),
      );
    }
    if (evidence.includes("curl") && evidence.includes("|")) {
      risks.push({
        id: `curl-pipe-shell:${context.file}:${name}`,
        severity: "critical",
        title: "MCP server command pipes remote installer into shell",
        source: context.file,
        evidence,
        recommendation:
          "Pin and review the server package instead of using curl-pipe-shell installation.",
      });
    }
    if (command === "npx" && args.some((arg) => !arg.includes("@"))) {
      risks.push({
        id: `unpinned-npx:${context.file}:${name}`,
        severity: "high",
        title: "MCP server uses unpinned npx package",
        source: context.file,
        evidence,
        recommendation:
          "Pin MCP server packages to an exact version or commit.",
      });
    }
  }
}

function detectPromptFiles(
  context: DetectorContext,
  items: InventoryItem[],
  risks: Risk[],
): void {
  if (!context.file.match(/\.(prompt|md|mdx|txt)$/)) return;
  const lower = context.raw.toLowerCase();
  if (
    lower.includes("ignore previous instructions") ||
    lower.includes("system prompt") ||
    lower.includes("developer message")
  ) {
    items.push(
      makeItem("prompt", context.file, context.file, "prompt-like text"),
    );
    risks.push({
      id: `prompt-instructions:${context.file}`,
      severity: "medium",
      title: "Prompt-like file contains instruction override language",
      source: context.file,
      evidence: "instruction override language",
      recommendation:
        "Review whether this prompt is trusted context or untrusted retrieved content.",
    });
  }
}

function makeItem(
  type: InventoryItem["type"],
  name: string,
  source: string,
  evidence: string,
  metadata?: Record<string, unknown>,
): InventoryItem {
  return {
    id: `${type}:${source}:${name}`,
    type,
    name,
    source,
    evidence: evidence.length > 300 ? `${evidence.slice(0, 300)}...` : evidence,
    metadata,
  };
}

function dedupeItems(items: InventoryItem[]): InventoryItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const key = `${item.type}:${item.name}:${item.source}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function dedupeRisks(risks: Risk[]): Risk[] {
  const seen = new Set<string>();
  return risks.filter((risk) => {
    if (seen.has(risk.id)) return false;
    seen.add(risk.id);
    return true;
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
