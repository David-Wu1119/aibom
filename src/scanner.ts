import fs from "node:fs/promises";
import path from "node:path";
import fg from "fast-glob";
import YAML from "yaml";
import { detectInventory } from "./detect.js";
import type {
  AiBom,
  InventoryItemType,
  Risk,
  ScanOptions,
  Severity,
} from "./types.js";

const DEFAULT_MAX_FILE_BYTES = 512_000;
const SCAN_GLOBS = [
  "package.json",
  "pnpm-lock.yaml",
  "package-lock.json",
  "yarn.lock",
  "**/*.{ts,tsx,js,jsx,mjs,cjs,py,json,yml,yaml,md,mdx,txt,prompt}",
  ".cursor/**/*.json",
  ".config/claude/**/*.json",
  ".github/**/*.yml",
  ".github/**/*.yaml",
];
const IGNORE_GLOBS = [
  "**/node_modules/**",
  "**/dist/**",
  "**/build/**",
  "**/.git/**",
  "**/coverage/**",
  "**/.next/**",
  "**/.turbo/**",
];

export async function generateBom(
  root: string,
  options: Partial<ScanOptions> = {},
): Promise<AiBom> {
  const scanRoot = path.resolve(root);
  const maxFileBytes = options.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES;
  const files = await fg(SCAN_GLOBS, {
    cwd: scanRoot,
    dot: true,
    absolute: true,
    onlyFiles: true,
    ignore: IGNORE_GLOBS,
    unique: true,
  });

  const items = [];
  const risks: Risk[] = [];
  let filesScanned = 0;

  for (const file of files.sort()) {
    const stat = await fs.stat(file);
    if (stat.size > maxFileBytes) continue;
    const raw = await fs.readFile(file, "utf8");
    filesScanned += 1;
    const relative = path.relative(scanRoot, file);
    const parsed = parseStructured(relative, raw);
    const detected = detectInventory({ file: relative, raw, parsed });
    items.push(...detected.items);
    risks.push(...detected.risks);
  }

  return {
    bom_format: "aibom",
    bom_version: "0.1",
    generated_at: new Date().toISOString(),
    root: scanRoot,
    files_scanned: filesScanned,
    items: dedupeById(items),
    risks: dedupeById(risks),
    summary: {
      by_type: summarizeTypes(items),
      by_severity: summarizeSeverities(risks),
    },
  };
}

export function hasRiskAtOrAbove(risks: Risk[], severity: Severity): boolean {
  return risks.some(
    (risk) => severityRank(risk.severity) >= severityRank(severity),
  );
}

function parseStructured(file: string, raw: string): unknown {
  try {
    if (file.endsWith(".json")) return JSON.parse(raw);
    if (file.endsWith(".yml") || file.endsWith(".yaml")) return YAML.parse(raw);
  } catch {
    return undefined;
  }
  return undefined;
}

function summarizeTypes(
  items: Array<{ type: InventoryItemType }>,
): Record<InventoryItemType, number> {
  const initial: Record<InventoryItemType, number> = {
    model: 0,
    provider: 0,
    mcp_server: 0,
    tool: 0,
    prompt: 0,
    dataset: 0,
    vector_store: 0,
    external_api: 0,
    secret_reference: 0,
    permission: 0,
  };
  for (const item of items) initial[item.type] += 1;
  return initial;
}

function summarizeSeverities(
  risks: Array<{ severity: Severity }>,
): Record<Severity, number> {
  return {
    low: risks.filter((risk) => risk.severity === "low").length,
    medium: risks.filter((risk) => risk.severity === "medium").length,
    high: risks.filter((risk) => risk.severity === "high").length,
    critical: risks.filter((risk) => risk.severity === "critical").length,
  };
}

function severityRank(severity: Severity): number {
  return ["low", "medium", "high", "critical"].indexOf(severity);
}

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}
