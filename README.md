# CodeGuard AI

**A local-first, multi-language coding workspace with explainable diagnostics, verified repair workflows, algorithm visualization, and optional AI assistance.**

CodeGuard AI helps students and developers understand errors, run small programs, inspect output, and improve code without sending their projects to a public execution server. It is a working personal portfolio project, not an always-on cloud service.

**Status:** Local release candidate • Public deployment intentionally postponed • No public demo URL

![CodeGuard AI home screen](portfolio/01-home.jpg)

## What it does

| Capability | Implementation |
| --- | --- |
| Code analysis | Python AST/API analysis; browser syntax and rule-based checks for other supported languages |
| Error repair | Deterministic suggestions first; optional local Ollama-assisted edits; preview, validation, bounded retry and Undo |
| Execution | Browser runtimes for supported subsets; Docker Project Lab for full-language toolchains and multi-file projects |
| Debugging | Runtime diagnostics, line navigation, Python/JavaScript recorded trace replay and watch inspection |
| Visual output | Output tables, charts and supported structured algorithm visualizations in the workspace |
| Projects | Local snapshots, import/export, opt-in tab recovery, optional authenticated backup |
| AI assistance | Local Qwen2.5-Coder 3B via Ollama: problem-solving, debugging, tests, complexity estimates and project edits |

**Nine runnable languages:** Python, JavaScript, TypeScript, C, C++, Java, C#, Go and PHP. JSON supports validation and repair, not execution. Runtime/library coverage differs by language and mode. No claim is made that every possible error can be repaired or that arbitrary graphical libraries are supported.

## See it in action

| Explain a failure | Repair and verify |
| --- | --- |
| ![Python division-by-zero diagnostic](portfolio/02-analysis.jpg) | ![Deterministic guard repair and successful run](portfolio/03-repair.jpg) |
| **Program input and output** | **Structured graph visualization** |
| ![Python input 21 and output 42](portfolio/04-execution.jpg) | ![Dijkstra visualization](portfolio/05-visualization.jpg) |

Screenshots are from the actual loopback application using synthetic programs and the browser execution mode. No account data or mocked AI responses are shown. [Project Lab screenshot](portfolio/06-project-lab.jpg) shows multi-file editing only. Project Lab supports Docker/Ollama separately; see [Technical documentation](TECHNICAL.md). Portfolio media are GitHub documentation assets, not part of the portable source-only ZIP.

## Architecture

![CodeGuard AI application architecture](portfolio/architecture.png)

- Browser/editor: JavaScript, React, TypeScript, CodeMirror and language-specific runtimes.
- Local API: Python 3.12 and FastAPI/Uvicorn for analysis and controlled Lab requests.
- Execution: isolated Docker jobs with resource restrictions and local language toolchains.
- AI: Ollama, using the qwen2.5-coder:3b model and constrained structured output for selected actions.
- Data: browser storage by default; optional Neon Auth and Data API backups. Hosted Render/Cloudflare configuration is prepared but not deployed.

## Run locally on Windows

### Prerequisites

- Git, Node.js 24 and npm, Python 3.12
- Docker Desktop with the Linux engine running for Project Lab
- Ollama with qwen2.5-coder:3b for optional AI tools

Clone once (existing users should update their current checkout instead):

```powershell
git clone --branch phase-2/review-panel https://github.com/KHN-7214/Codeguard-ai.git
cd Codeguard-ai
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Start-CodeGuard.ps1
```

On a new installation, prepare the Docker image and model using `npm.cmd run lab:setup` if needed. The first launch may need internet for dependencies. For a lighter browser-only session, append `-BrowserOnly` to Start-CodeGuard.ps1. Keep the terminal open while using **http://127.0.0.1:8000/**. Press Ctrl+C to stop the local server.

### Verify, update, and export

```powershell
# Stop the previous server first; start Docker Desktop and Ollama.
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Verify-Windows.ps1 -LiveAI

# Safe update on the clean review branch.
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Update-CodeGuard.ps1

# Portable source-only archive from committed files.
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Export-CodeGuard.ps1
```

These are separate operations, not a block to run all at once: the verifier opens the application and keeps the server alive. The verification report is written under `reports/phase10-verification.json`. Reports are local and tied to the source and built assets.

## Verification evidence

The browser-profile suite for functional release commit `6b21de6` passed **33 stages, 0 failures, 4 skipped**. It used real Chromium and loopback HTTP, trusted Linux fixtures, and explicitly identified mocked AI/cloud services. On the developer's Windows PC, earlier Docker language checks passed and the three live Ollama fixtures (cases, project edits and alternatives) passed after the structured-response fix. A complete final Windows run for the latest checkout is still required; these results do not certify production security or live account flows.

- [Final local release guide](PHASE-10.md) — profiles and limits
- [Technical documentation](TECHNICAL.md) — components, repair, storage and safety boundaries
- [Development guide (historical walkthrough preserved)](DEVELOPMENT.md)
- [Demo and Windows verification checklist](DEMO-CHECKLIST.md)
- [Portfolio and interview preparation](PORTFOLIO.md)
- [Hosting and account acceptance](HOSTING.md)

## Privacy and safety

Run trusted code only. Never expose the desktop Docker socket or local Lab to the internet. AI suggestions and static findings can be wrong; passing one input is not proof of general correctness. Guest projects are local to the browser origin; account backup is optional. Export important data before clearing local storage.

Public deployment is intentionally postponed. Hosting configuration and draft notices are available for future review; there is no claim of a hosted production service.

License: [LICENSE](LICENSE).
