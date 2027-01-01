# Optional self-hosted integration

The public product needs no configuration. Only an operator with authorized services should run this separate path. Live diagnostics, sync, evaluations and searches can use quotas or incur charges.

1. Use Node 22 and install with `npm ci`. Copy `.env.example` to an ignored `.env.local` in your private installation. Set `APP_MODE=live`, `COMPASS_ENABLE_LIVE=true` and the exact app origin in `APP_BASE_URL`.
2. Use a private Supabase project with anonymous authentication and appropriate redirect origins. Apply [the initial migration](../supabase/migrations/202612290001_compass.sql) on a fresh database. Check row policies and the private bucket. Provide the public Supabase URL and publishable key and a separate server secret. Optional admin UUIDs identify operator accounts.
3. Supply an authorized Gemini key, an available model and the full personal HTTPS MCP endpoint with the exact trusted host. The MCP URL is a credential. Never expose it, the model key or a server secret through a public variable.
4. Check the [source provenance](REFERENCES.md) and rights to process the documents. Review source changes before running `npm run setup:live`. This can synchronize sources and contact providers. `npm run doctor:live` is a separate live probe. Rebuild after changes to browser settings.
5. A configured instance uses `/live`. Missing or invalid opt-in settings leave the browser demo at the root and a diagnostic at `/live`. An unavailable active KB can still fail live health. The `/demo` route never needs service access.
6. For a separately deployed authorized installation, use `npm run verify:live-deployed -- --base-url https://YOUR-HOST` and `npm run verify:live` on the deployed revision. These commands are intentionally separate from portfolio verification. Review data handling, redirect origins, authorization, hosting terms and budgets before exposing an instance.

The optional integration sends data to providers. Read the [privacy boundary](SECURITY_AND_PRIVACY.md) and [MCP contract](MCP_CONTRACT.md) first. No credential or operator action is needed for the public demo.
