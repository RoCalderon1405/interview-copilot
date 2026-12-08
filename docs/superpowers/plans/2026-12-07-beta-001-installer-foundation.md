# BETA-001 Internal Installer Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the desktop app one testable, dependency-free owned-backend lifecycle and prepare, without implementing, the packaged same-origin loopback runtime and Windows x64 installer decisions that the first internal BETA-001 installer needs.

**Architecture:** First add a pure Node module that starts and owns one child, waits for an injected instance-bound readiness probe under a whole deadline, and stops only that child with observed-exit accounting. Electron wiring is deferred to an approved launch contract. The packaged same-origin UI/API contract, launch identity, runtime layout and installer artifact are staged behind explicit owner decisions and are not executable until those decisions are recorded.

**Tech Stack:** Electron main process (CommonJS), Node `node:test`, existing FastAPI `create_app`, existing HTTP contract, Windows x64.

**Spec:** [BETA-001 proposed installer design](../../architecture.md#beta-001--internal-installer-foundation-proposed-design) with [BETA-001 roadmap scope](../../roadmap.md#beta-001--private-windows-beta-closes-this-version-planned-top-priority).

## Status and authority

**Existing owner-approved scope (2026-12-04):**
- This block covers only the desktop app plus its local backend lifecycle, one non-private example and one manual exact retrieval that returns an answer with source.
- Packaged capture is a separate, not-yet-approved block.
- The beta stays private and invited. This block authorizes no delivery, publishing or distribution.
- Packaging tools, new dependencies, downloads, runtime layout and any contract change still need explicit approval.
- Development/production separation, renderer sandbox, origin restrictions, IPC boundaries and audio consent remain unchanged.

**Technical proposals pending ratification (not decided by this plan):**
- Electron starts and owns a single backend child, waits for readiness and stops only that child.
- The installed app serves UI and API from one private loopback origin on an OS-assigned port with a per-launch identity.
- Installation is per-user Windows x64 without elevation unless a chosen tool proves otherwise; installation stays separate from `%LOCALAPPDATA%\InterviewCopilot`.
- The existing HTTP routes and payloads stay stable.

**This document is a plan, not an approval and not evidence.** It records no implementation, test result, Windows acceptance or packaging decision.

## Global Constraints

- Target is Windows x64, per-user. Prefer no elevation. A tool that requires elevation is a recorded deviation, never an assumption.
- The installed app must start and stop without a terminal, a separate Python/Node install, an API key, an implicit model download or external network.
- Preserve the existing HTTP contract for development: `GET /health`, `GET/POST/DELETE /documents`, `POST /answers`, `GET /live/status` and the session routes. The child lifecycle must not probe a fixed port or unauthenticated `/health`.
- Development stays unchanged: `npm run dev` on `http://127.0.0.1:5173` and `dev-api.bat` on `http://127.0.0.1:8765`. No environment override is added to `main.cjs`.
- Data stays in `COPILOT_DATA_DIR` or `%LOCALAPPDATA%\InterviewCopilot` via `apps/api/app/main.py:default_data_dir`; never inside the install directory.
- Do not package owner data, configuration, keys, databases, transcripts or model caches.
- Packaged capture stays blocked. `apps/desktop/electron/main.cjs:openLiveCapture` must keep returning `false` when `!isDev`.
- No RAG indexing, retrieval order, Practice Mode, cloud provider, CV or distribution change.
- No `null` origin, no CORS weakening, no renderer credential and no token in URLs, logs, IPC payloads or helper arguments.
- No new package, installer tool, runtime download or dependency in Tasks 1-2. Tasks 3-6 are blocked until the named decisions are recorded.
- **Platform truth:** Tasks 1-2 use fake `spawn`, fake readiness and fake timers only. They prove the module contract, not Windows process behavior, graceful termination, named-pipe/port readiness, real `kill`, or installer acceptance. Those remain PENDING VALIDATION.
- No `git add`, commit, push or history change. Every task stops for owner review.

## Review Focus

1. A readiness probe that accidentally targets another process or instance: the module must report failure, never adopt or show ready.
2. A backend that exits after readiness: the app must not keep presenting itself as ready.
3. Closing the app during startup, after failure, or twice: no false `stopped`, no unhandled rejection and an explicit unconfirmed outcome when exit is not observed.
4. A clean Windows machine with no toolchain or network: install, start, one exact answer with source and close must work without help.
5. An install or update next to existing user data: the data directory must survive and no fixture may overwrite real data.
6. A packaged page: no `file://` persistence, no `null` origin and no capture window.

---

## Contracts

### Contract C1: owned child lifecycle (executable part)

The module owns exactly the child it spawned. It performs no preflight network probe, never adopts a listener or pid it did not spawn, and never reports `stopped` without observing that child's `exit`.

| Case | Input | Required result |
|---|---|---|
| Spawn failure | `spawn` throws | `{ok:false, code:'spawn_failed'}`; no pid |
| Child error | Child emits `error` before readiness | `{ok:false, code:'child_error'}`; no retry |
| Early exit | Child emits `exit` before readiness | `{ok:false, code:'exited_before_ready'}`; no readiness retry |
| Readiness | Injected `probe()` resolves `true` for this instance | `{ok:true, pid}`; phase `ready` |
| Per-probe deadline | `probe()` stays pending past `readinessCallTimeoutMs` | `{ok:false, code:'readiness_timeout'}`; termination requested |
| Whole deadline | Time passes `startupDeadlineMs` with readiness still pending | `{ok:false, code:'startup_timeout'}`; termination requested |
| Probe error | `probe()` rejects | `{ok:false, code:'readiness_error'}`; fail closed |
| Stop requested | Ready child receives `kill()` and later emits `exit` | `{ok:true, code:'exited'}`; phase `stopped` only after `exit` |
| Hard request sent | No `exit` after `stopGraceMs`; `kill('SIGKILL')` sent and later `exit` observed | `{ok:true, code:'exited_after_hard_kill'}`; phase `stopped` |
| Exit unconfirmed | No `exit` observed after `stopHardMs` | `{ok:false, code:'exit_unconfirmed'}`; phase `error`, pid retained, never `stopped` |
| Repeated calls | Second `start()` or `stop()` | Same coalesced promise; no second spawn or kill request |
| Unexpected exit | Ready child emits `exit` without `stop()` | Phase `error`, code `exited_unexpectedly`, pid cleared |

Readiness is an injected function of the spawned instance, not a fixed URL. `child.kill()` and `child.kill('SIGKILL')` are termination requests only; only the observed `exit` event counts as termination. On Windows, `kill()` may terminate the process rather than give the app a graceful shutdown path, so the module makes no graceful-shutdown claim. Errors are allowlisted codes only. The module never logs the command, environment, token, readiness payload or child output.

### Contract C2: packaged same-origin loopback runtime (blocked)

Not executable until decision D2 is recorded. Required contract once approved:
- The installed window loads one private loopback page; API calls use the same origin. No `file://` page in packaged mode.
- The port is OS-assigned, not fixed, and bound to `127.0.0.1`.
- Private routes require an ephemeral per-launch credential held by the Electron main process. The renderer never receives it.
- Readiness is bound to the launched instance and its assigned origin/credential. It is not inferred from an unauthenticated fixed-port `/health` probe.
- `Origin: null`, foreign origins and missing credentials are rejected. Do not weaken `TrustedHostMiddleware`, CORS or the existing cross-origin write middleware.
- Development keeps its Vite origin and fixed API port.

### Contract C3: installation and data separation (blocked until C2/packaging)

- The install directory is read-only product content.
- The data directory remains `%LOCALAPPDATA%\InterviewCopilot` unless `COPILOT_DATA_DIR` is explicitly set.
- Install, update and uninstall do not delete the data directory without explicit user action.
- Validation uses non-private synthetic data only.

### Contract C4: capture stays out

- In packaged mode, no capture window is created and no capture permission is requested.
- Existing main-renderer media denial and the `live-capture` partition rules are unchanged.

---

## File Structure

- `apps/desktop/electron/backend.cjs` (create): dependency-free owned-child lifecycle. No Electron import and no HTTP probe.
- `apps/desktop/electron/backend.test.cjs` (create): `node:test` contract tests with fake `spawn`, fake instance-bound readiness and fake timers.
- `apps/desktop/package.json` (modify): add `electron/backend.test.cjs` to `test:electron`.
- `apps/desktop/electron/main.cjs` (deferred, Task 3 only): consume the lifecycle after the launch contract is approved. No environment override.
- `apps/desktop/electron/main.test.cjs` (deferred, Task 3 only): extend the VM harness after approval.
- `apps/api/app/main.py` (deferred, Task 4): static UI serving, origin/token enforcement. Not touched now.
- `apps/desktop/src/api.ts` (deferred, Task 4): relative API base. Not touched now.
- `apps/api/tests/test_api.py` (deferred, Task 4): origin/readiness contract tests. Not touched now.

No existing plan was found under `docs/superpowers/plans/`; this file is the first plan there.

---

### Task 1: Start one owned child with instance-bound readiness and deadlines

**Status:** Ready for execution after this plan is approved. No new dependency. Fake process tests only.

**Files:**
- Create: `apps/desktop/electron/backend.cjs`
- Test: `apps/desktop/electron/backend.test.cjs`
- Modify: `apps/desktop/package.json` (`test:electron` string only)

**Interfaces:**
- Consumes: Node built-ins only. Injected `spawn`, `readiness` and `timers`.
- Produces:
  - `createOwnedChild(options) -> { start, state }` for Task 1; Task 2 adds `stop`.
  - `options`: `{spawn, command, args = [], cwd, env, readiness, startupDeadlineMs = 20000, readinessCallTimeoutMs = 1000, readinessIntervalMs = 250, timers = defaultTimers}`.
  - `readiness(instance) -> {probe: () => Promise<boolean>, cancel?: () => void}`; called once after spawn with `{pid}`. `probe` is bound to that instance. There is no preflight and no fixed URL.
  - `timers`: `{now(): number, setTimeout(fn, ms): id, clearTimeout(id)}`.
  - `start(): Promise<{ok:true, pid:number} | {ok:false, code:'spawn_failed'|'child_error'|'exited_before_ready'|'readiness_timeout'|'startup_timeout'|'readiness_error'}>`.
  - `state(): {phase:'idle'|'starting'|'ready'|'error', pid:number|null, owned:boolean, code:string|null}`.

- [ ] **Step 1: Write the failing instance-bound start test**

Create `apps/desktop/electron/backend.test.cjs` with `node:test`, `node:assert/strict`, `node:events`, a fake child exposing `pid`, `kill(signal)`, `once` and `on`, and a fake clock exposing `now`, `setTimeout`, `clearTimeout` and `advance`.

```js
test('start spawns first and readiness is bound to that instance', async () => {
  const events = [];
  const child = new FakeChild(4242);
  const lifecycle = createOwnedChild({
    spawn: () => { events.push('spawn'); return child; },
    command: 'C:\\fake\\backend.exe',
    readiness: (instance) => {
      events.push('readiness:' + instance.pid);
      return { probe: async () => true };
    },
    timers: fakeClock(),
  });
  assert.deepEqual(await lifecycle.start(), { ok: true, pid: 4242 });
  assert.deepEqual(events, ['spawn', 'readiness:4242']);
  assert.deepEqual(lifecycle.state(), { phase: 'ready', pid: 4242, owned: true, code: null });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `cd apps/desktop && node --test electron/backend.test.cjs`
Expected: FAIL because `backend.cjs` does not exist.

- [ ] **Step 3: Implement start ownership and deadlines in `apps/desktop/electron/backend.cjs`**

Use `module.exports = { createOwnedChild }`. Call `spawn(command, args, {cwd, env, windowsHide:true, stdio:'ignore'})` exactly once and record `owned` only from that child. Attach one `exit` and one `error` listener before readiness. Compute `deadlineAt = timers.now() + startupDeadlineMs`. Create readiness only after spawn. For each probe, cap the call at `min(readinessCallTimeoutMs, deadlineAt - timers.now())`; a pending probe at that cap returns `readiness_timeout` or `startup_timeout`. A rejection returns `readiness_error`. Between false probes wait `readinessIntervalMs` through `timers`. On any start failure request `child.kill()` once, keep phase `error`, and never set `stopped`. Cache one `startPromise`; `start()` returns that promise directly, not an async wrapper, so a second call is the same promise. Do not log command, environment, readiness data or child output.

- [ ] **Step 4: Add the remaining start tests**

- `spawn throw returns spawn_failed`: `spawn` throws; result `{ok:false, code:'spawn_failed'}`; pid `null`.
- `child error before readiness returns child_error`: emit `error`; no retry.
- `exit before readiness returns exited_before_ready`: emit `exit`; a later probe is ignored.
- `readiness false then true becomes ready`: `probe` returns `false`, then `true`; spawn once.
- `pending probe returns readiness_timeout`: `probe` never settles; advance `readinessCallTimeoutMs`; result `readiness_timeout`; `killCalls.length === 1`; phase `error`, never `stopped`.
- `whole deadline includes pending readiness`: set `readinessCallTimeoutMs: 5000`, `startupDeadlineMs: 1000`; advance 1000; result `startup_timeout`; `killCalls.length === 1`.
- `probe rejection fails closed`: result `readiness_error`.
- `second start returns the same promise`: `assert.strictEqual(lifecycle.start(), lifecycle.start())`; one spawn.
- `unexpected exit after ready is explicit`: emit `exit`; phase `error`, code `exited_unexpectedly`, pid `null`.

- [ ] **Step 5: Run the focused test**

Run: `cd apps/desktop && node --test electron/backend.test.cjs`
Expected: PASS for all Task 1 cases.

- [ ] **Step 6: Register the test and run the existing Electron suite**

Modify `apps/desktop/package.json` so `test:electron` is:
`node --test electron/main.test.cjs electron/credentials.test.cjs electron/backend.test.cjs`

Run: `cd apps/desktop && npm run test:electron`
Expected: PASS; existing Electron and credential contracts are unchanged.

- [ ] **Step 7: Stop for review**

Run: `git status --short` and `git diff -- apps/desktop/electron/backend.cjs apps/desktop/electron/backend.test.cjs apps/desktop/package.json`.
Do not stage or commit. Report the focused output and the diff summary, including that only fakes were exercised.

---

### Task 2: Observed-exit stop, hard-bound outcome and coalesced teardown

**Status:** Ready for execution after this plan is approved. No new dependency. Fake process tests only.

**Files:**
- Modify: `apps/desktop/electron/backend.cjs`
- Test: `apps/desktop/electron/backend.test.cjs`

**Interfaces:**
- Consumes: Task 1 `createOwnedChild`.
- Produces:
  - `options` gains `{stopGraceMs = 2500, stopHardMs = 2500}`.
  - `start()` gains failure code `'stopped_during_start'`.
  - `stop(): Promise<{ok:true, code:'not_started'|'exited'|'exited_after_hard_kill'|'already_exited'} | {ok:false, code:'exit_unconfirmed'}>`.
  - `state()` gains phases `'stopping'|'stopped'`; phase `stopped` requires an observed `exit`.

- [ ] **Step 1: Write the failing graceful-stop test**

```js
test('stop requests termination and reports stopped only after the exit event', async () => {
  const child = new FakeChild(4242);
  const lifecycle = readyLifecycle(child);
  await lifecycle.start();
  const stopping = lifecycle.stop();
  let settled = false;
  stopping.then(() => { settled = true; });
  await Promise.resolve();
  assert.equal(settled, false);
  assert.equal(child.killCalls.length, 1);
  child.emit('exit', 0, null);
  assert.deepEqual(await stopping, { ok: true, code: 'exited' });
  assert.deepEqual(lifecycle.state(), { phase: 'stopped', pid: null, owned: true, code: 'exited' });
});
```

Add a `readyLifecycle(child)` test helper that injects `spawn: () => child`, `readiness: () => ({ probe: async () => true })` and the fake clock.

- [ ] **Step 2: Run it and confirm it fails**

Run: `cd apps/desktop && node --test electron/backend.test.cjs`
Expected: FAIL because `stop` is not a function.

- [ ] **Step 3: Implement bounded `stop()`**

Cache one `stopPromise`; `stop()` returns that promise directly, not an async wrapper, so concurrent calls share it. If no child was spawned, resolve `{ok:true, code:'not_started'}` without a kill. If the child already exited, resolve `{ok:true, code:'already_exited'}`. Otherwise set phase `stopping`, reuse the start failure's single graceful request if one exists and otherwise call `child.kill()` once, and wait for `exit` until `stopGraceMs`. On grace expiry call `child.kill('SIGKILL')` once and wait again until `stopHardMs`. Set phase `stopped` and clear the pid only after the `exit` event. If no `exit` is observed after `stopHardMs`, return `{ok:false, code:'exit_unconfirmed'}`, set phase `error`, keep the pid and never claim `stopped`. A stop during starting sets a cancellation flag, calls `readiness.cancel?.()`, races each pending probe against that flag, requests termination once, and makes `start()` resolve `{ok:false, code:'stopped_during_start'}`. Do not log kill signals or child output.

- [ ] **Step 4: Add the remaining teardown tests**

- `stop before start returns not_started`: no kill.
- `stop twice shares one promise and one kill`.
- `grace expiry sends SIGKILL but still waits for exit`: advance `stopGraceMs`; assert second kill; emit `exit`; result `exited_after_hard_kill`, phase `stopped`.
- `hard bound without exit returns exit_unconfirmed`: advance both bounds; result `{ok:false, code:'exit_unconfirmed'}`; phase `error`; pid retained; never `stopped`.
- `late exit after unconfirmed is observed`: emit `exit` after the failure; pid clears and phase becomes `stopped`; the earlier outcome remains the honest failure.
- `stop during starting cancels and waits`: pending readiness, call `stop`, assert `start()` resolves `stopped_during_start`; emit `exit`; stop resolves `exited`.
- `unexpected exit after ready is reported`: stop returns `already_exited`; phase `error`, code `exited_unexpectedly`, pid `null`.
- `start failure only requests termination`: after `readiness_timeout`, `killCalls.length === 1`; a later `stop()` without exit keeps one graceful request and returns `exit_unconfirmed`.

- [ ] **Step 5: Run the focused test**

Run: `cd apps/desktop && node --test electron/backend.test.cjs`
Expected: PASS for Tasks 1-2 cases.

- [ ] **Step 6: Run the Electron regression**

Run: `cd apps/desktop && npm run test:electron`
Expected: PASS.

- [ ] **Step 7: Stop for review**

Run: `git status --short` and `git diff -- apps/desktop/electron/backend.cjs apps/desktop/electron/backend.test.cjs`.
Do not stage or commit. State that real Windows termination is not established by these fakes.

---

### Task 3: Electron wiring after the D1 launch contract is approved

**Status:** BLOCKED. D1 below is **PROPOSED, NOT APPROVED**, and the approved packaged runtime specification does not exist yet. No temporary environment override and no fixed-port readiness. Do not start from this plan alone and do not change the current packaged behavior before approval.

**D1 proposed launch contract (2026-12-07) — PROPOSED, NOT APPROVED**

- Lifecycle: use the existing `createOwnedChild` from `apps/desktop/electron/backend.cjs` (the actual export; the earlier `startOwnedChild()` name was illustrative). No new module, code-only placeholder or parallel abstraction.
- Development: the compiled/development default is unchanged. No spec is read, no child is spawned and the Vite window opens as today.
- Launch specification: only in packaged mode, from an app-controlled packaged runtime source approved with D3. D1 does not choose the executable path, arguments, working directory, environment or readiness implementation, and it authorizes no package or runtime choice. No environment override, fixed URL, HTTP probe or security change is introduced by D1.
- Startup: once wired, the owned backend child must be ready before the packaged UI window is created. `main.cjs` calls `createOwnedChild(...).start()` before `createWindow()` and creates the window only for `{ok:true}`.
- Failure: once wired, a startup failure shows one fixed localized (EN/ES) message, creates no app window and quits.
- Teardown: once wired, app quit and window-close share one bounded `stop()`; repeated quit/close reuses the same promise and issues no second kill request. An unobserved exit remains an explicit failure (`exit_unconfirmed`) and is never reported as `stopped`.

**D1/D3 compatibility (PROPOSED, NOT APPROVED):** D1 stays runtime-agnostic; the D3 proposal below supplies the packaged runtime source and layout D1 requires. A combined D1+D3 decision can unlock the Task 3 wiring block. D2 (HTTP/auth) remains pending, so that decision would not make the packaged UI functional or choose an origin, header or credential mechanism.

**Files (only after approval):**
- Modify: `apps/desktop/electron/main.cjs`
- Modify: `apps/desktop/electron/main.test.cjs`

**Interfaces to ratify before coding:**
- The approved launch contract supplies the packaged executable, arguments, working directory, environment and instance-bound readiness. D1 requires this source; it does not define it.
- `main.cjs` imports `createOwnedChild` from `./backend.cjs` and calls `start()` before `createWindow()`. On failure it shows one fixed localized message and quits without creating the window.
- `before-quit` and `window-all-closed` share one bounded `stop()`; a second quit does not issue another kill request and an unconfirmed exit is not mapped to `stopped`.
- No `COPILOT_OWN_BACKEND`, `COPILOT_BACKEND_LAUNCH`, hard-coded health URL, environment override or security/HTTP contract change is introduced.

**Inspection evidence (2026-12-07 — Tasks 1–2):**
- `backend.cjs`, `backend.test.cjs` and the `test:electron` change were verified only as uncommitted files in the isolated `beta-001-backend-lifecycle` worktree at inspection. They are not present in the inspected commit `a38a581`; the worktree is detached at `24cd15b`.
- Prior fake-process tests establish the module contract, not real Windows child spawn, readiness, termination or installer behavior. Runtime behavior remains PENDING VALIDATION.

**Revised verification (2026-12-07):** the named `beta-001-backend-lifecycle` worktree is clean at commit `f453157`, which contains `backend.cjs`, `backend.test.cjs` (32 tests at inspection) and the `test:electron` registration. The earlier detached/uncommitted note is retained as historical evidence and is now stale. These tests remain fake-process only; no real child, port or Windows behavior is proven.

**Required tests after approval:**
- Development default is unchanged: no child is spawned, no launch specification is read and the Vite window opens.
- Approved packaged launch starts one owned child before the window; readiness is bound to that child and the window appears only after ready.
- Startup failure shows one fixed EN/ES message, creates no app window and quits.
- App quit and window close share one bounded stop; repeated quit/close issues one kill request.
- An unconfirmed exit remains explicit (`exit_unconfirmed`, phase not `stopped`).
- Existing `packaged renderer cannot open Vite-origin capture window` and main-renderer media-denial tests still pass.

**Why blocked:** D1 is proposed only; the packaged runtime source and instance readiness are not approved. Choosing them here would decide an unapproved runtime contract and change packaged behavior. D2 (same-origin loopback/credential) and D3 (packaging/runtime layout) remain pending.

---

### Task 4: Packaged same-origin loopback UI/API and per-launch identity

**Status:** BLOCKED. Requires decision D2 (contract change) and D3 (runtime layout). Do not start this task from this plan alone.

**Files (only after approval):**
- Modify: `apps/api/app/main.py` static UI serving, origin checks and private-route credential check
- Modify: `apps/desktop/electron/main.cjs` packaged URL, `trustedUrl`, session header injection
- Modify: `apps/desktop/src/api.ts` relative API base in packaged mode
- Modify: `apps/api/tests/test_api.py`
- Modify: `apps/desktop/electron/main.test.cjs`

**Interfaces to ratify before coding:**
- Packaged page origin `http://127.0.0.1:<OS-assigned>`; readiness is bound to that launched instance; private routes require `X-Copilot-Launch` (name to be ratified).
- Electron main holds the token and injects it with `session.webRequest.onBeforeSendHeaders` for that origin only. The renderer, IPC, URLs and logs never see it.
- Development keeps `http://127.0.0.1:5173` and the fixed `8765` API base.

**Required tests after approval:**
- Root page is served by the backend and is not `file://`.
- `/answers` without the launch header is rejected; with it, the existing exact-answer-with-source response is unchanged.
- `Origin: null` and a foreign origin are rejected.
- The token is absent from `window`, preload, IPC payloads and main logs.
- Existing dev-origin tests, upload, answer and semantic tests still pass.

**Why blocked:** This changes the existing packaged `file://` behavior, the fixed API base in `apps/desktop/src/api.ts:3` and FastAPI CORS/origin rules. Those are contract changes that require explicit owner approval.

---

### D3 proposed backend runtime and installation layout (2026-12-07) — PROPOSED, NOT APPROVED

This is a decision proposal for Task 5. It selects no installer tool, build command, package version or dependency. No build or install is authorized.

**Preferred shape (proposal):** one standalone Windows x64 backend executable in a private installed `resources` subfolder, with its runtime DLLs and package files beside it (one folder, not a single-file archive extracted on every launch). The folder is read-only product content during normal use. A one-folder layout keeps the launch path stable and avoids per-launch extraction into a temporary directory; the trade-off is more files to sign and scan. An installer may compress them on disk, but the installed result is one folder. Starting this runtime performs no implicit model or dependency download, no audio capture and no cloud request; CV remains out of scope.

**Exact proposed paths (relative to the installed root):**
- Frontend: `resources\app.asar\dist\` — the existing compiled Vite output; `main.cjs` already resolves `../dist/index.html` from `resources\app.asar\electron`.
- Backend: `resources\backend\interview-copilot-backend.exe` — the single owned launch target.
- Backend dependencies: `resources\backend\` — runtime DLLs and package directories beside the executable; final filenames come from the approved build tool.
- User data: `%LOCALAPPDATA%\InterviewCopilot` (or `COPILOT_DATA_DIR`) — outside the installation; never written under `resources` or the install root.

These paths assume the standard Electron `app.asar` plus `resources` layout. If the approved tool cannot produce them, that is a recorded deviation, not a silent change.

**Embedded CPython — considered and not preferred for this slice.** Shipping an embeddable CPython distribution (`python.exe`, its DLLs, site configuration, wheels and a launcher) beside the app would also avoid per-launch extraction and keep the interpreter private. It adds a second bootstrap and layout to maintain, and it still requires every native wheel beside it. For this slice, one standalone backend executable built from the app is the smaller integration surface and gives `createOwnedChild` one process to own. This is a preference, not a measured performance claim; a Windows x64 build must still prove it.

**Port and readiness (proposal):** the backend binds an OS-assigned port on `127.0.0.1` and never uses the development fixed `8765`. Readiness is a bounded launch handshake emitted by the owned child to its parent over a private parent-child channel, not an unauthenticated fixed-port `/health` request. The handshake carries only what the parent needs to identify the launched instance (for example the assigned loopback port); it carries no secret, credential, private content or document data, and nothing sensitive is passed in arguments or logged.

**Seam impact:** `apps/desktop/electron/backend.cjs:createOwnedChild` currently spawns with `stdio: 'ignore'` (around line 334). A stdio handshake therefore requires amending that seam under an explicit, narrowly approved contract in a later code block; it is not changed here. If approved, the seam change must stay compatibility-safe for the existing tests and must not add a fixed URL probe.

**Still open:** D2 (same-origin HTTP/UI/auth mechanism) is not decided. D3 does not choose whether the backend serves the frontend, how routes are authenticated or what headers are used.

**Combined decision to unlock Task 3 wiring (proposal):** record one owner decision that approves D1 as proposed and approves this D3 runtime layout and stdio handshake as the packaged runtime source, authorizing only the Task 3 Electron wiring block next. It would not approve an installer tool, a build, D2, packaged capture, downloads, cloud or CV.

**Candidate tools:** none selected or approved. Existing checked-in evidence does not name a packaging or build tool, so this plan does not guess one, its version or its licence. Task 5 remains blocked until the owner names and approves the tool and the build.

---

### Task 5: Package the runtime and build the Windows x64 installer

**Status:** BLOCKED. D3 above is **PROPOSED, NOT APPROVED**; the installer tool and any package/build are separately gated. Model inclusion is out of scope for this block and is not decided here. No tool is chosen here.

**Decision record required before any command:**
- Packaging tool and version, with licence and maintenance status.
- Backend runtime shape: standalone executable or embedded interpreter; exact file layout under the install directory.
- Native dependencies and redistributables, including whether elevation is required.
- Artifact name, version, SHA-256 and uninstall behavior.
- Update behavior that preserves `%LOCALAPPDATA%\InterviewCopilot`.

**Acceptance tests after approval and build:**
- Clean Windows x64 per-user install starts the app and owned backend without a terminal, Python, Node, API key or network.
- The approved instance-bound readiness succeeds before the window shows; failed readiness fails closed and creates no window.
- One non-private synthetic Q&A file imports and one manual exact question returns `match_type = exact_qa`, an answer and a source.
- Close and quit leave no backend process; a second start works.
- The data directory is outside the install directory; uninstall and update preserve a synthetic file.
- Packaged capture is blocked; no media permission request is made.
- No owner data, key, database or model cache is in the artifact.

**Evidence location after execution:** `docs/live-mode.md`, with the exact build, SHA-256, machine state and remaining gaps. Not written by this plan.

---

### Task 6: Manual first-use acceptance

**Status:** BLOCKED until Task 5 produces an artifact. This is acceptance, not implementation.

- [ ] On clean Windows x64, install, start and close without help or a terminal.
- [ ] Import the non-private example and get one exact sourced answer.
- [ ] Confirm no orphan backend and a clean second start.
- [ ] Confirm the installed app still blocks capture.
- [ ] Record the evidence and any failure in `docs/live-mode.md`; never include private content.
- [ ] Request owner authorization before any publish, tag or distribution. None is authorized here.

---

## Decision points for the owner

| ID | Decision | Needed by | Recommendation |
|---|---|---|---|
| D1 | Propose (not approve) the owned-child launch contract and Electron wiring: real `createOwnedChild`, development unchanged, approved packaged runtime source required before wiring | Task 3 | Record D1 as proposed; do not wire or change packaged behavior until D1 and the D3 runtime source are approved |
| D2 | Ratify same-origin loopback UI/API, OS-assigned port and main-process-held launch credential | Task 4 | Approve only after reviewing the contract change to `apps/desktop/src/api.ts` and FastAPI origin rules |
| D3 | Propose (not approve) the backend runtime and install layout: one-folder standalone x64 backend under `resources\backend\`, frontend under `resources\app.asar\dist\`, OS-assigned port, owned-child handshake readiness; installer tool and build still gated | Task 5; runtime source for Task 3 | Record the proposed layout; no tool, version, dependency or build is approved |
| D4 | Approve bundled Vosk capture | Separate block | Not part of this plan |
| D5 | Authorize real Windows acceptance and any later publish | Task 6 | Acceptance only; publishing stays separately gated |

## Self-Review

**1. Spec coverage**

| Proposed design item | Plan task |
|---|---|
| Owned child with instance-bound readiness and deadlines | Tasks 1-2; wiring Task 3 (D1) |
| No adoption of a foreign listener or pid | Task 1, C1 |
| Observed-exit teardown; explicit unconfirmed outcome | Task 2, C1 |
| Same-origin loopback UI/API, no `null` origin, launch identity | Task 4 (D2, blocked) |
| Per-user x64 install, no elevation preferred | Task 5 (D3, blocked) |
| Install and user data separated | C3, Task 5 |
| Non-private example and exact answer with source | Task 5 acceptance, Task 6 |
| Capture blocked | Existing `openLiveCapture` guard, Task 3 regression, Task 5 acceptance |
| Development unchanged | Global Constraints, Tasks 1-3 regressions |
| No packaging/tool/dependency decision here | Tasks 3-5 marked blocked |

**2. Step scan:** Each executable step names a file, an exact test or command, and an expected result. Blocked tasks state the decision and contract first, so no implementer can start them from this plan alone.

**3. Type consistency:** `createOwnedChild`, `start`, `stop`, `state`, phases `idle|starting|ready|stopping|stopped|error` and codes `spawn_failed|child_error|exited_before_ready|readiness_timeout|startup_timeout|readiness_error|stopped_during_start|exited|exited_after_hard_kill|already_exited|exit_unconfirmed|exited_unexpectedly` are used consistently in Tasks 1-2.

**4. Review Focus:** All six focus items map to C1-C4, Task 3 required tests or Task 5 acceptance. The absent packaged-origin and installer tests belong to blocked tasks and are not claimed as covered now.

**5. Platform truth:** Tasks 1-2 exercise fakes only. Windows termination, real child exit, process-tree cleanup and installer behavior are PENDING VALIDATION until a real Windows run is authorized.

**6. Proportion:** Tasks 1-2 define interfaces and test assertions, not full bodies. Tasks 3-6 are deliberately decision records and acceptance criteria, because their implementation would require unapproved tools or contract changes.

**Evidence for this document only:** focused link check, trailing-whitespace check, `git status --short` and a diff summary. No application test suite was run for this document-only change. No code, configuration, architecture or roadmap file was modified. No Git, RSC or dependency action was taken.
