# Alumnx Jobs contract

**Discovery status — blocked pending a personal endpoint.** The participant guide names two operations but provides no JSON schemas. The repository includes no purported live fields or portal results.

Run `npm run mcp:inspect` in live mode. The official MCP TypeScript SDK 1.32.3 initializes Streamable HTTP over HTTPS on the configured trusted host. A 404 or 405 during initialization allows one legacy SSE attempt. Authorization failures stop immediately. The session closes in finally. A new server connection is created for each workflow.

Only `search_jobs_by_keyword` and `search_jobs_by_resume` pass dispatch. A single resume call and at most two keyword calls are allowed. The implementation generally adds one keyword based on the selected role or an evidenced skill. No model selects an operation. Unknown operations are rejected before networking. A controlled transport test advertises a forbidden operation and proves it cannot be called.

Discovery finds a single applicable string field from the actual schema. Ajv validates all required fields, types, formats and additional properties. Unsupported input structures produce MCP_CONTRACT_UNSUPPORTED. Inspect the field names and fingerprints in ignored `artifacts/private/mcp-contract.json`. An unsupported file-only or nested contract may require adapter changes. Do not guess a payload or print a credential to debug it.

Results can be structured records, JSON text or explicitly labeled lines. We keep technical fields and valid original HTTP(S) URL strings. Identity uses portal ID first, then the exact URL, then a hash of title, employer, location and description. The first occurrence wins. The ordering is retrieval order across calls. Missing links stay absent. No listing is opened automatically. Availability, internal search costs and real ranking quality remain unverified.
