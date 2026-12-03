---
name: Memory Management
description: Use when a task needs prior durable project context or decision lookup; keeps memory concise, selective, incremental and free of private data.
---

# Memory Management

Lightweight, project-local continuity. This skill explains when and how to read or update durable project memory. It does not grant authorization and does not add storage, background work or automation.

The skill ID is `memory-management`; load it with the `skill` tool only when the task needs it. The body and any memory files are not injected automatically.

## When to use

Use this skill when:

- a task depends on prior durable technical decisions;
- canonical documentation must be located before editing;
- the user asks to recall or record project context.

Do not use it for one-off tasks, broad exploration or merely because the skill exists. Read only the relevant sections.

## Canonical sources

Paths below are repository-root-relative. `AGENTS.md` always takes precedence over memory or this skill.

| Need | Canonical source |
| --- | --- |
| Authority, scope, security, testing and Git rules | `AGENTS.md` |
| Design decisions and system boundaries | `docs/architecture.md` |
| Tasks, status and current work | `docs/roadmap.md` |
| Acceptance evidence and limitations | `docs/live-mode.md` |
| Setup and usage | `README.md`, `docs/setup.md` |
| Keyterm profiles | `docs/technical-vocabulary.md` |
| Agent permissions and configuration (read-only) | `opencode.jsonc` |

Never use memory or this skill as authorization to implement work, expand scope or override canonical documentation.

## Read workflow

1. Identify the exact question that needs continuity.
2. Read `AGENTS.md` when scope, authority or safety is unclear.
3. Open only the sections of the canonical source that answer the question.
4. Prefer the canonical source over summaries or memory.
5. If the canonical source does not resolve the question and `.opencode/memory/decisions.md` exists, consult it only for the specific gap and validate each cited reference. If the file is absent or has no supporting evidence, do not invent a decision.
6. Treat unverified, planned or pending content as such; do not turn hypotheses into facts.

## What to remember

Record only durable, verified and authorized technical decisions that improve future work:

- the decision and its date;
- the rationale;
- a verifiable, non-sensitive reference.

Do not store hypotheses, temporary status, full task history, conversation logs, repeated canonical content, credentials, CV content, transcripts, personal data or other private content.

## Update workflow

1. Verify that the decision is durable, technically verified and authorized.
2. Update the canonical source first. Avoid duplicating existing content.
3. If no canonical destination exists, only then consider the optional `.opencode/memory/decisions.md` with one concise entry and a verifiable non-sensitive reference. Do not create an empty or duplicate file.
4. Search for existing entries and merge instead of appending duplicates.
5. Update incrementally and remove stale information instead of rewriting everything.
6. Do not modify the application, user data, configuration, models or effort settings to support memory.

## Privacy and safety

- Never store credentials, API keys, tokens, CV contents, transcripts, personal data or private user content.
- Do not log private content or persist Live audio or transcripts.
- Do not add automatic injection, background tasks, new storage, plugins, MCP servers, dependencies, databases or agents.

## Quality check

Before writing, confirm the entry is relevant, concise, verified, canonical, duplicate-free, non-sensitive and consistent with `AGENTS.md`. If not, do not write it.
