# AIBOM Schema

The generated JSON document uses:

- `bom_format`: always `aibom`
- `bom_version`: currently `0.1`
- `items`: inventory entries with `type`, `name`, `source`, `evidence`, and optional `metadata`
- `risks`: severity-ranked findings with a recommendation
- `summary`: counts by item type and risk severity

The schema is intentionally small for v0.1 so it can be consumed by CI, MCPGuard, AIAttest, or later governance tools.
