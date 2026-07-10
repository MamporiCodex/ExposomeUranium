# ExposomeUranium — Supabase & Hedera EDI setup

Three one-time steps take the app from demo mode to a fully cloud-backed,
tamper-evident system. The publishable (anon) key is already wired in the app;
these steps enable data persistence and Hedera anchoring.

## 1. Phase 1 — workspace persistence (auth already works)

Run `schema.sql` in the Supabase SQL editor (project `mlxypuqxadlwowtbvrot`).
Creates `eu_workspaces` (RLS, per-user). After this, signing in syncs the whole
workspace (exposure records, actions, compliance checklist) to the cloud.

## 2. Phase 2 — normalized model, RBAC & evidence

Run `schema-phase2.sql`. Adds:

- `eu_orgs`, `eu_org_members` — organizations with roles
  (`owner`, `rpo`, `hygienist`, `physician`, `viewer`).
- `eu_workers` — per-worker identity (employee no, SEG, classification).
- `eu_exposure_records`, `eu_dose_records`, `eu_actions` — normalized,
  org-scoped, each carrying a `content_hash`.
- `eu_evidence` — sealed evidence roots + Hedera anchor metadata.
- Row Level Security throughout: read requires org membership; write requires
  `owner`/`rpo`/`hygienist`. Membership checks use `SECURITY DEFINER` helpers to
  avoid recursive policies.

The **Evidence Integrity** tab writes sealed roots to `eu_evidence` as soon as
this schema exists.

## 3. Hedera anchoring (server-side — private key never in the browser)

The Edge Function `functions/anchor-evidence` submits pending evidence roots to
the Hedera Consensus Service and writes back the sequence number and consensus
timestamp.

```bash
# create an HCS topic once (Hedera portal or SDK), then:
supabase secrets set \
  HEDERA_OPERATOR_ID=0.0.xxxx \
  HEDERA_OPERATOR_KEY=302e... \
  HEDERA_TOPIC_ID=0.0.yyyy \
  HEDERA_NETWORK=testnet \
  SERVICE_ROLE_KEY=<service_role_key>

supabase functions deploy anchor-evidence
```

Invoke it after a seal, or on a schedule (Supabase cron / pg_cron). Optionally
route to the existing **SRG-EDI** service (`PackerM3/srg-edi`, FastAPI + Hedera
HCS) instead of this function — the on-chain message format is compatible.

To surface the anchor reference in the UI, set on Vercel the neutral-named var
`NEXT_PUBLIC_ANCHOR_REFERENCE` (kept generic so the ledger vendor is not exposed
client-side; map it to your HCS topic id).
