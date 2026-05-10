import type { AiBom, InventoryItem, Risk } from "./types.js";

export function renderTextReport(bom: AiBom): string {
  const lines = [
    "AIBOM inventory",
    `Root: ${bom.root}`,
    `Files scanned: ${bom.files_scanned}`,
    `Items: ${bom.items.length}`,
    `Risks: ${bom.risks.length}`,
    "",
  ];

  if (bom.items.length) {
    lines.push("Inventory:");
    for (const item of bom.items) {
      lines.push(`- [${item.type}] ${item.name} (${item.source})`);
    }
    lines.push("");
  }

  if (bom.risks.length) {
    lines.push("Risks:");
    for (const risk of bom.risks) {
      lines.push(
        `- [${risk.severity.toUpperCase()}] ${risk.title} (${risk.source})`,
      );
      lines.push(`  Fix: ${risk.recommendation}`);
    }
  } else {
    lines.push("No high-signal AI inventory risks detected.");
  }

  return `${lines.join("\n")}\n`;
}

export function renderMarkdownReport(bom: AiBom): string {
  const lines = [
    "# AIBOM Report",
    "",
    `- Root: \`${bom.root}\``,
    `- Generated: \`${bom.generated_at}\``,
    `- Files scanned: ${bom.files_scanned}`,
    `- Inventory items: ${bom.items.length}`,
    `- Risks: ${bom.risks.length}`,
    "",
    "## Inventory",
    "",
    "| Type | Name | Source | Evidence |",
    "| --- | --- | --- | --- |",
    ...bom.items.map(renderItemRow),
    "",
    "## Risks",
    "",
  ];

  if (!bom.risks.length) {
    lines.push("No high-signal AI inventory risks detected.");
  } else {
    lines.push(
      "| Severity | Finding | Source | Recommendation |",
      "| --- | --- | --- | --- |",
      ...bom.risks.map(renderRiskRow),
    );
  }

  return `${lines.join("\n")}\n`;
}

function renderItemRow(item: InventoryItem): string {
  return `| ${escapeCell(item.type)} | ${escapeCell(item.name)} | ${escapeCell(item.source)} | ${escapeCell(item.evidence)} |`;
}

function renderRiskRow(risk: Risk): string {
  return `| ${escapeCell(risk.severity)} | ${escapeCell(risk.title)} | ${escapeCell(risk.source)} | ${escapeCell(risk.recommendation)} |`;
}

function escapeCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\n/g, " ");
}
