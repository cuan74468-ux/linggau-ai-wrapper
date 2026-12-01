# Linggau AI Studio — AI Wrapper

Modular workspace for Gemini Canvas, using HTML/CSS/JavaScript without a build, personal API key, database or paid infrastructure.

## Current state — 1 December 2026

- Development candidate: `daily-preview-candidate`, 47 workspaces (42 registered + 5 dedicated) and a separate assistant.
- Stable remains 0.1.0; public preview is a separate pinned release. Candidate is **not approved for publication**.
- Daily photo scope: local sharpening, existing transparency, simple flat backgrounds, portrait and guided product selection with user review. Complex automatic product separation is experimental and off by default. Benchmark gates remain failing.
- Local calculators, address labels, promo poster and QRIS layout; selected visual/text tools use the account's available Gemini Canvas capability. No unlimited usage promise.

## Architecture

Canvas shell owns transport, empty injected API key, allowed models, one request in flight, 120-second timeout, immutable module SHA loading and recovery. CDN modules own registry, prompt contracts, local processing, UI and session results. Reference fidelity instructions are not deterministic identity verification. Photo-preserving mode does not send the source photo to Gemini; custom backdrop descriptions may be sent. Model dependencies can be loaded from third parties. Favorites contain tool IDs only; chat and assets are session memory.

## Verification & release

- `node --experimental-default-type=module --test tests/*.test.js` (Node 22)
- `node --experimental-default-type=module tests/browser/run.mjs`
- CI also runs real local vision benchmarks, strict product gates, immutable CDN and live public-pointer checks. Provider calls in smoke tests are mocks, not actual Gemini output validation.
- [Release scope and Canvas UAT](docs/release-candidate-uat.md)
- [P0 ledger](docs/p0-acceptance.md) · [Tool audit ledger](docs/tool-acceptance-audit.md)
- [Loader contract](docs/loader-hardening.md) · [Signed distribution prototype (not active)](docs/signed-distribution.md)

Use a new isolated test Canvas with a reviewed full SHA, not a mutable branch or the original shared Canvas. Do not change public pointers, Stable, or the QA branch without authorization. Real provider quality, account access, device memory, terms/quota and commercial distribution remain unresolved. No claim of production approval.
