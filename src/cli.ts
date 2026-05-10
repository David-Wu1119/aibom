#!/usr/bin/env node
import fs from "node:fs/promises";
import { Command } from "commander";
import pc from "picocolors";
import {
  generateBom,
  hasRiskAtOrAbove,
  renderMarkdownReport,
  renderTextReport,
} from "./index.js";
import type { Severity } from "./types.js";

type GenerateOptions = {
  json?: boolean;
  markdown?: string;
  out?: string;
  maxFileBytes: string;
  failOn: "none" | Severity;
};

async function main(): Promise<void> {
  const program = new Command()
    .name("aibom")
    .description("Generate an AI bill of materials for agent and LLM apps.")
    .version("0.1.0");

  program
    .command("generate")
    .alias("scan")
    .description("Generate an AI bill of materials for a repository.")
    .argument("[path]", "Repository path.", ".")
    .option("--json", "Print JSON instead of text.", false)
    .option("--out <path>", "Write JSON BOM to a file.")
    .option("--markdown <path>", "Write Markdown report to a file.")
    .option("--max-file-bytes <bytes>", "Maximum file size to scan.", "512000")
    .option(
      "--fail-on <severity>",
      "Fail at or above severity: none, low, medium, high, critical.",
      "critical",
    )
    .action(async (target: string, options: GenerateOptions) => {
      const maxFileBytes = Number.parseInt(options.maxFileBytes, 10);
      if (!Number.isFinite(maxFileBytes) || maxFileBytes <= 0) {
        throw new Error("--max-file-bytes must be a positive integer.");
      }

      const failOn = parseFailOn(options.failOn);
      const bom = await generateBom(target, { maxFileBytes });

      if (options.out)
        await fs.writeFile(
          options.out,
          `${JSON.stringify(bom, null, 2)}\n`,
          "utf8",
        );
      if (options.markdown)
        await fs.writeFile(options.markdown, renderMarkdownReport(bom), "utf8");

      if (options.json) console.log(JSON.stringify(bom, null, 2));
      else console.log(renderTextReport(bom));

      if (failOn !== "none" && hasRiskAtOrAbove(bom.risks, failOn)) {
        process.exitCode = 2;
      }
    });

  await program.parseAsync(process.argv);
}

function parseFailOn(value: string): "none" | Severity {
  if (
    value === "none" ||
    value === "low" ||
    value === "medium" ||
    value === "high" ||
    value === "critical"
  )
    return value;
  throw new Error(
    "--fail-on must be one of none, low, medium, high, critical.",
  );
}

main().catch((error: unknown) => {
  console.error(pc.red(error instanceof Error ? error.message : String(error)));
  process.exitCode = 1;
});
