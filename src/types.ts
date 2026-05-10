export type Severity = "low" | "medium" | "high" | "critical";

export type InventoryItemType =
  | "model"
  | "provider"
  | "mcp_server"
  | "tool"
  | "prompt"
  | "dataset"
  | "vector_store"
  | "external_api"
  | "secret_reference"
  | "permission";

export type InventoryItem = {
  id: string;
  type: InventoryItemType;
  name: string;
  source: string;
  evidence: string;
  metadata?: Record<string, unknown>;
};

export type Risk = {
  id: string;
  severity: Severity;
  title: string;
  source: string;
  evidence: string;
  recommendation: string;
};

export type AiBom = {
  bom_format: "aibom";
  bom_version: "0.1";
  generated_at: string;
  root: string;
  files_scanned: number;
  items: InventoryItem[];
  risks: Risk[];
  summary: {
    by_type: Record<InventoryItemType, number>;
    by_severity: Record<Severity, number>;
  };
};

export type ScanOptions = {
  maxFileBytes: number;
};
