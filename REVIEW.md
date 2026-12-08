# REVIEW.md — Interview Copilot

What the reviewer reads first. Drafted with `02-DOCS/wiki/sdd/constitution.md`; amend both together.

## What failure looks like here

1. Capture consent bypassed or weakened: capture reachable from the main renderer, no real click in the isolated nonpersistent window, or packaged capture enabled without its own separate approval and acceptance.
2. Private data mishandled: credentials in the renderer, IPC, plaintext logs, SQLite, repositories or installers; Live audio or transcripts persisted; private content logged; or owner data bundled in installers. Authorized local document storage and display stay intact.
3. Retrieval or AI provenance drift: changed RAG order, a suggestion presented as sourced or verified, or retrieval/indexing changed without explicit approval.
4. Silent provider or artifact change: automatic cloud switch, implicit model download, or a new dependency/service/model without approval.
5. Lifecycle leak: an orphan backend after close or crash, or a process killed that the app did not start.
6. Acceptance claimed from mocks or deterministic checks for Windows, audio, network, model or conferencing behavior.

## Paths to skip

- `node_modules/`, `apps/desktop/dist/`, `build/`, `apps/api/__pycache__/`.
- `.rsc/`, `.opencode/rsc/` and generated harness state.
- `apps/api/tests/fixtures/` when the diff cannot affect parsing; review fixtures when it can.
- `package-lock.json` only when the diff cannot affect dependencies, supply chain or the install lifecycle; review it when it can.

## Nit cap

At most 3 nits per review; the rest are dropped.

## Always-human paths

- `apps/desktop/electron/**` — windows, capture, credentials, IPC.
- `apps/api/app/live.py` and the token/WebSocket authorization path; `apps/api/app/main.py` origin/host gates.
- Windows credential helpers and provider key management.
- Installer, packaging, update and teardown code (future work).
- `AGENTS.md`, `docs/architecture.md` boundaries and this constitution.

Listing a path here informs review. To enforce a block, it must be mirrored into `.rsc/sello-config.json` `risk.raise`, which is not configured in this task.

## Summary starts with a count

Every review opens with the count, for example: "3 findings: 1 blocker, 2 nits".
