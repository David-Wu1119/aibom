import { describe, expect, it } from "vitest";
import { generateBom, hasRiskAtOrAbove } from "../src/index.js";

describe("AIBOM scanner", () => {
  it("generates inventory and risk summary for an AI app fixture", async () => {
    const bom = await generateBom("tests/fixtures");

    expect(bom.files_scanned).toBeGreaterThan(0);
    expect(
      bom.items.some((item) => item.type === "model" && item.name === "gpt-4o"),
    ).toBe(true);
    expect(
      bom.items.some(
        (item) => item.type === "provider" && item.name === "openai",
      ),
    ).toBe(true);
    expect(
      bom.items.some(
        (item) => item.type === "mcp_server" && item.name === "filesystem",
      ),
    ).toBe(true);
    expect(
      bom.items.some(
        (item) => item.type === "vector_store" && item.name === "pinecone",
      ),
    ).toBe(true);
    expect(bom.items.some((item) => item.type === "secret_reference")).toBe(
      true,
    );
    expect(bom.risks.some((risk) => risk.id.includes("unpinned-npx"))).toBe(
      true,
    );
    expect(hasRiskAtOrAbove(bom.risks, "high")).toBe(true);
  });
});
