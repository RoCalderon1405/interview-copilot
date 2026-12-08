---
type: constitution
title: interview-copilot — Constitution
description: Draft completed from AGENTS.md and existing project docs; awaiting owner ratification.
tags: [sdd, constitution]
timestamp: 2026-12-08T00:44:39Z
topic: sdd
status: draft
version: draft
---

# interview-copilot — Constitution

> **borrador — pendiente de ratificación.**
> Draft completed from `AGENTS.md`, `docs/architecture.md` and the roadmap. It becomes binding only
> when the owner ratifies it: drop `status: draft`, set `version: v1.0.0`, and log the ratification.
> Stack mechanics stay in the source documents; every principle below cites the document that owns it.

## Known facts (from onboarding)

- Goal: Preparar y validar la beta privada de Windows de Interview Copilot
- Project kind: software · software scope: growing
- How code changes land: branches closed with a pull request; the default branch is closed to direct work (`--workflow branches`).
- Stack evidence: Detected at install: node, python, react (from package.json, requirements.txt). Confirmed below against the manifests.

## 1. Stack canon

1. The current stack, detected from the manifests and recorded as evidence rather than as a new constraint: Electron 39 + React 19 + TypeScript 5.8 (`strict: true`) built with Vite 6, plus a local Python FastAPI backend (`fastapi>=0.115,<1`). Sources: `apps/desktop/package.json`, `apps/desktop/tsconfig.json`, `apps/api/requirements*.txt`. — [AGENTS.md §Scope](../../../AGENTS.md#scope-and-authority)
2. Local-first, not SaaS: each user runs the backend on their own machine and controls their own documents and knowledge base. Do not introduce a hosted service. — [AGENTS.md §Scope](../../../AGENTS.md#scope-and-authority)
3. Optional capabilities stay in their extra requirements files (`requirements-live.txt`, `requirements-semantic.txt`, `requirements-deepgram.txt`, `requirements-dev.txt`); no model, key or provider artifact is downloaded implicitly. — [AGENTS.md §Security](../../../AGENTS.md#security-and-product-invariants)

## 2. Quality bar

4. `npm run build` (`tsc --noEmit` + `vite build`) and `npm run lint:electron` (syntax check) pass with zero errors. — [AGENTS.md §Evidence](../../../AGENTS.md#evidence-and-delivery)
5. Checks match the change: documentation-only work runs only focused documentation checks; behavior changes require a test that failed before and passes after; build and the relevant suites run when the change can affect them (`cd apps/api && python -m pytest -q`; `npm run test:electron`, `test:ui`, `test:audio` for the affected area). Run focused checks first, then required regressions. — [AGENTS.md §Test discipline](../../../AGENTS.md#test-discipline)
6. Tests for changed behavior are written before or with the behavior, protect a distinct contract, boundary or risk, and fail without the change. No test exists only to raise a count. — [AGENTS.md §Test discipline](../../../AGENTS.md#test-discipline)
7. Mocks and deterministic checks never establish Windows, audio, network, model or conferencing acceptance. — [AGENTS.md §Evidence](../../../AGENTS.md#evidence-and-delivery)

## 3. Conventions

8. The backend keeps pragmatic Clean Architecture dependency direction (domain, application ports, infrastructure adapters, presentation transport, bootstrap composition) and preserves existing HTTP/WS contracts during migration. The desktop stays feature-oriented. — [AGENTS.md §Engineering](../../../AGENTS.md#engineering), [architecture](../../../docs/architecture.md#approved-direction--incremental-refactoring)
9. Public Python APIs carry professional English docstrings and strict typing; comments explain non-obvious decisions. — [AGENTS.md §Engineering](../../../AGENTS.md#engineering)
10. User-facing Live and Settings copy ships in EN and ES, with one term per concept. — [roadmap BETA-001](../../../docs/roadmap.md#beta-001--private-windows-beta-closes-this-version-planned-top-priority)
11. Documentation ownership is fixed: `README.md`, `docs/architecture.md`, `docs/roadmap.md` (single task board), `docs/live-mode.md`, `docs/technical-vocabulary.md`; task status never goes into `AGENTS.md`. — [AGENTS.md §Documentation ownership](../../../AGENTS.md#documentation-ownership)

## 4. Branching & shipping

12. Work happens on a branch off the default branch and lands through a pull request; direct work on the default branch is not allowed. — Accepted onboarding plan (`02-DOCS/wiki/harness/installation-plan.md`).
13. No agent stages, commits, pushes or rewrites history without explicit owner authorization. — [AGENTS.md §Git workflow](../../../AGENTS.md#git-workflow)
14. **Git authorship is the human's.** No `Co-Authored-By` an AI, no "generated with" footer. Fixed rsc principle, enforced at the `ship` phase.

## 5. Security & privacy floor

15. Windows system-audio capture includes all Windows output and requires informed consent plus a real click inside the isolated, nonpersistent capture window. The main Electron renderer stays sandboxed without capture permissions. — [AGENTS.md §Security](../../../AGENTS.md#security-and-product-invariants)
16. IPC carries only validated, bounded events, never raw audio or credentials. — [AGENTS.md §Security](../../../AGENTS.md#security-and-product-invariants)
17. Live audio and transcripts are never persisted, and private content is never logged. — [AGENTS.md §Security](../../../AGENTS.md#security-and-product-invariants)
18. Credentials stay server-side or in Windows storage and outside the renderer, IPC, plaintext logs, SQLite, repositories and installers; OpenCode credentials are never read or imported. — [AGENTS.md §Security](../../../AGENTS.md#security-and-product-invariants)
19. Provider selection is explicit: Vosk stays the local STT default, cloud STT needs separate informed audio consent, and the LLM provider is independent of STT. — [AGENTS.md §Security](../../../AGENTS.md#security-and-product-invariants)
20. Live retrieval order is fixed: normalized exact Q&A with source → optional semantic Q&A labeled for review → no documentary evidence. AI suggestions stay separate, unverified and source-free. — [AGENTS.md §Security](../../../AGENTS.md#security-and-product-invariants)
21. Cloud LLM use requires explicit provider selection and disclosure, and sends only the detected question, necessary instructions and current fixed examples — never the full transcript, audio or documents; no automatic cloud switch. — [AGENTS.md §Security](../../../AGENTS.md#security-and-product-invariants)
22. Screen-sharing exclusion is best effort, never proof of invisibility. Capture is Windows development-only with restricted origins; packaged support needs separate approval and acceptance. — [AGENTS.md §Security](../../../AGENTS.md#security-and-product-invariants)

## 6. UX / accessibility floor

23. For user-facing first-use and Live UI work, as documented in BETA-001: each state has one clear primary action; errors offer one concrete recovery; controls are keyboard-reachable, legible at 125%/150% scaling, and Stop is always reachable. — [roadmap BETA-001](../../../docs/roadmap.md#beta-001--private-windows-beta-closes-this-version-planned-top-priority)

## 7. Performance budgets

24. Streaming buffers are bounded; obsolete results are cancelled or suppressed on replacement, stop, disconnect or session finish, then resources are released. — [AGENTS.md §Engineering](../../../AGENTS.md#engineering)
25. For work that reports latency or performance, acceptance requires recorded p50/p95 evidence; until MET-001 sets a budget, no budget or acceptance is asserted. — [roadmap MET-001](../../../docs/roadmap.md#official-task-board)

## 8. Knowledge & decisions

26. Every significant decision is appended with date, options and why to `02-DOCS/wiki/sdd/decisions.md` (created on first entry); harness decisions stay in `02-DOCS/wiki/harness/decisions.md`. Fixed rsc principle.
27. Status uses IMPLEMENTED, VALIDATED, PENDING VALIDATION, PLANNED or UNKNOWN, and the roadmap row is updated with the task. — [AGENTS.md §Evidence](../../../AGENTS.md#evidence-and-delivery)
28. Do not expand scope or run independent product research; new dependencies, models, services, downloads or generators need explicit owner approval. — [AGENTS.md §Scope](../../../AGENTS.md#scope-and-authority)

## Definition of Done (the merge bar `verify` runs against)

A change ships only when ALL hold:

- [ ] Focused checks match the change: documentation-only work passes focused documentation checks; behavior changes have a test that failed before and passes after; relevant suites are green (principles 5–7).
- [ ] Build and syntax lint pass when the change can affect them (principle 4).
- [ ] Layer boundaries, docstrings and documentation ownership are respected (principles 8–11).
- [ ] Work is on a branch for review; nothing is staged, committed or pushed without owner authorization; human authorship holds (principles 12–14).
- [ ] Consent, IPC, logging, credential, retrieval and provider rules are unchanged or explicitly approved (principles 15–22).
- [ ] For affected UI work, EN/ES copy, keyboard/scaling and one-recovery errors hold (principle 23).
- [ ] For affected streaming or lifecycle work, buffers are bounded and obsolete work is cancelled (principle 24).
- [ ] No unmeasured latency or platform acceptance is claimed (principles 7 and 25).
- [ ] Decisions are logged, status and roadmap are accurate (principles 26–27).
- [ ] Scope is approved and no dependency, model or service was added unapproved (principle 28).

## Amendment log (append-only)

| Date | Version | Change | Why |
|------|---------|--------|-----|
| 2026-12-08 | draft | Draft generated by `rsc onboard`. | The SDD floor needs a constitution; ratification is the `constitution` phase's. |
| 2026-12-08 | draft | Completed the onboarding skeleton from `AGENTS.md`, `docs/architecture.md` and the roadmap; every principle cites its existing owner. | The SDD floor needs testable rules before the first SDD feature; ratification remains the owner's. |
