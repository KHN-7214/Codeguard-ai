# Phase 7 — Local release readiness (steps 61–70)

61. Public asset contract: startup checks every shell file against the file on disk.
62. Offline shell consistency: service-worker cache list checked against the contract.
63. Settings → Install & offline access → Connection checks → Check local tools.
64. Read-only Docker engine and sandbox-image-label availability checks.
65. Read-only Ollama model availability check, without generating a response.
66. One combined report for regression, HTTP, browser and selected execution checks.
67. Browser-only verification profile for development without Docker.
68. Docker verification profile for all nine executable languages plus JSON validation.
69. Optional real Ollama fixture quality checks, separately labeled.
70. Offline-browser and diagnostics regressions; local release notes and recovery instructions.

## Windows

Stop a running CodeGuard server first (Ctrl+C). From the repository folder:

    powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Verify-Windows.ps1

This selects the Docker profile, rebuilds the sandbox using Docker's normal build
cache, prepares the dependencies, runs the individual checks and opens the app only
if the selected checks pass. The test report records all passed, failed, skipped and
interrupted stages in `reports/phase7-verification.json`. No user project contents,
test stdout, account secrets or credentials are included. A report only exists
after the suite starts. Check its timestamp for the current run.

For an optional no-Docker browser profile:

    powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Verify-Windows.ps1 -BrowserOnly

On Windows, the Phase 1/2 browser tests, native fixture checks that need Linux or Docker,
and the full language execution suite are explicitly skipped. The browser test profile uses a fixture
for benchmark timing. This does not establish real Docker execution.

For live model quality verification, first start Docker Desktop and Ollama, and make
sure `ollama list` includes `qwen2.5-coder:3b`. Then use:

    powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Verify-Windows.ps1 -LiveAI

Live model tests use fixed prompts and independent examples. They may take several
minutes and can fail because model responses vary. Their output is not saved in
the combined report; the existing AI quality script stores fixture answers in its
own temporary folder. No public deployment, schema changes or live account tests.

For daily startup use `Start-CodeGuard.ps1` instead of rebuilding and retesting.
If a check fails, inspect the first failing stage and the report; never force a Git
reset or delete the browser's saved data as a remedy. Settings' local readiness
checks are availability hints, not execution results or a security certification.

Run `npm run check` for the existing quick regression suite (including the new
diagnostics contract). The browser/HTTP suite requires the prepared local server.
