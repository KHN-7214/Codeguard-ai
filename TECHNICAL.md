# CodeGuard AI — Technical documentation

## Problem and solution

Learners often juggle an editor, compiler, debugger, documentation and a separate visualizer. CodeGuard brings these activities together in a local-first workspace. The central design decision is to distinguish a source-level finding, an observed runtime error, a proposed repair and an independently verified result.

## Architecture

See the [architecture image](portfolio/architecture.png) in the GitHub version of the repository.

```mermaid
flowchart LR
    U[Developer] --> B[Browser workspace]
    B --> E[Browser analyzers and runtimes]
    E --> O[Output and visualizations]
    B --> A[Loopback FastAPI]
    A --> P[Python AST analysis]
    A --> L[Optional local Project Lab]
    L --> D[Restricted per-job Docker container]
    L --> M[Optional Ollama model]
    B --> S[Browser storage]
    B -. explicit sign-in and backup .-> N[Neon Auth and Data API]
    subgraph Future hosting — not deployed
        F[Cloudflare gateway] -.-> R[Render web origin]
    end
```

### Component map

| File / component | Purpose |
| --- | --- |
| frontend/index.html, app.js, workspace CSS | Workspace layout, navigation and editor orchestration |
| editor.ts, ui.tsx, analyze.mjs, extra.mjs | CodeMirror editor, React results and rules/parsing |
| api.py | FastAPI application, Python analysis, health and local diagnostics |
| runner.mjs, native-input.mjs, ts-worker.mjs | Browser execution paths, input and TypeScript handling |
| frontend/console.js, quality.js | Runtime diagnostics, repair orchestration, user cases and trace tools |
| lab.py, lab_guest.py, Dockerfile.lab | Loopback Lab API, language toolchains, bounded compile/run/trace |
| frontend/lab.js | Multi-file project UI, AI operations, review/apply and trace playback |
| structured.js, data.mjs, visualizer.tsx, traces.ts | Visualization data validation, charts and recorded algorithm steps |
| cloud.mjs, backup.mjs, schema.sql | Optional identity, backup format, access policy and revision handling |
| release_assets.py, release_identity.py, release_review.py | Build completeness, source/shell identities and report checks |
| verify_release.py, Verify-Windows.ps1 | Regression orchestration and selected-profile launch |
| release_bundle.py, Update-CodeGuard.ps1 | Committed-source ZIP integrity and fast-forward update safeguards |
| hosted.py, private_runner.py, edge/worker.mjs, render.yaml | Optional future hosted contracts; not publicly deployed |

## Request and repair flows

1. The editor sends the current Python source to the loopback analysis endpoint; other checks use browser rules and language parsers.
2. Findings are shown with severity, line, explanation and available changes. A runtime failure is distinct from a static warning.
3. A deterministic correction is preferred when a safe rule exists. Complex suggestions can request the local model through the Lab.
4. Candidate edits are matched against current source, with exact anchors and bounds for structured project edits. The original is not replaced merely because a model produced text.
5. The relevant runtime/validator checks the candidate using supplied input, and optional reviewed test cases strengthen the gate. Failed verification can trigger a bounded retry. Invalid or stale candidates must not overwrite the current code.
6. Accepted changes refresh the editor and analysis; comparison and Undo preserve user control.

Coverage is not universal. Syntax success and a successful run are not equivalent to general algorithmic correctness. JSON is parsed and repaired as data.

## Local execution and AI

The project runtime builds a temporary restricted Docker job, limits resources and network access, and collects bounded output. The configured image includes nine language toolchains. A test/compile-only path is distinguished from a run. Trace playback for Python and JavaScript records a finite sequence of execution steps; it is not an unrestricted interactive debugger for every language.

The optional local Ollama model is qwen2.5-coder:3b. Selected case generation, project patches and alternatives request structured JSON; validation rejects incompatible or incomplete answers. Model quality varies with specification and input. Model generation is not proof of execution.

## Storage and privacy

The editor and project tools use local/session storage. A user can explicitly save snapshots, export a JSON/ZIP project or enable tab recovery. Recovery is not durable after closing the tab. Optional sign-in and backup use Neon; row-level policies scope backups to the authenticated owner, and revision checks detect conflicts. The app remains usable without login. No claim of verified live cross-account behavior is made until disposable-account tests are completed.

## Testing strategy

- Unit/contract tests: Python API, rule checks, AI schemas and mocked provider failures.
- Actual browser tests: Chromium clicks, execution, repair, data rendering, persistence and responsive layouts.
- Actual local workload: 100 analysis requests at concurrency 10; this measures loopback API work, not hosted throughput.
- Local source packaging: temporary Git repository, committed blobs, SHA-256 manifests, tamper/traversal rejection.
- Windows Docker profile: all-language run/build/repair checks with the intended image.
- Live AI profile: fixed input/output fixtures through the actual local model and Docker.
- Live cloud/staging acceptance: not established by mocked contracts or a local report.

See [Phase 10](PHASE-10.md) for the final verification command and report interpretation. A docs-only commit also changes the source fingerprint; rerun verification for the new checkout when final acceptance is needed.

## Current limitations

- Browser-only runtime support is a subset, and native libraries and GUI programs are not universally supported.
- No public runner, AI API or always-on hosted website is deployed.
- Docker isolation and local testing are not a comprehensive security certification.
- Real cloud account and two-account acceptance tests are pending.
- Hosting is subject to provider quotas, terms and separate approval.
