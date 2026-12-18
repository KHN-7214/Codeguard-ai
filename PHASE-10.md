# Phase 10 — Final local release candidate (91–100)

91–92. Source and current built-shell SHA-256 identities; Settings diagnostics show the release and abbreviated shell fingerprint.
93–94. Combined report records the source, shell, Git commit if available and checkout state. Review rejects stale reports, missing stages and invalid totals.
95–96. Local-only deployment preflight for local, web, AI, isolated runner, or full configuration profiles. Checks variable shapes, independent secret keys, disabled tools and endpoint separation. Does not print secrets or make provider calls.
97–98. Updated release and privacy notes; explicit operator approval, staging account tests and public hosting checklist.
99–100. Complete selected-profile regression report, source package verification and final local handoff. No public deployment.

## Recommended Windows commands

Stop CodeGuard in its previous terminal. In the repository root, keep Docker Desktop running and use:

    powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Verify-Windows.ps1

For live fixed-fixture Ollama checks as well, add `-LiveAI` (start Ollama and install the expected model first). Use `-BrowserOnly` without Docker. The verifier runs the chosen tests, writes reports/phase10-verification.json, reviews the report against the current source and built assets, and only then opens the local app. Skipped tests remain skipped. Existing reports from older phases cannot certify the new release.

Daily startup:

    powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Start-CodeGuard.ps1

Optional source-only package: see [Phase 9](PHASE-9.md). To recheck the current report without rerunning tests:

    .venv\Scripts\python.exe release_review.py

## Before considering public access

1. Pass the Docker language and optional Ollama fixture profiles on the intended local machine. Review failures; do not overwrite working code with unverified suggestions.
2. Use a disposable account and non-sensitive project to check Neon sign-in, email verification, revision conflicts, account separation, restore and deletion. Local backup browser tests do not establish real Neon integration.
3. Confirm the hosting plan, billing/spending caps, resource quotas, intended origins, provider security and data handling. Review PREVIEW.md as a draft; publish reviewed notices only after operator approval.
4. If a hosted configuration is deliberately prepared, deployment_preflight.py --profile web/ai/runner/full checks only the shapes of variables in the current process. Do not obtain or paste production secrets simply to run this check. It cannot establish that provider values match. Default profile local requires no credentials.
5. Approve public exposure separately. Keep AI and execution disabled until their independent staging checks, isolation review, abuse limits and rollback procedure are accepted. Never publish the desktop Docker socket or local runner.
6. Run approved staging checks and measure actual production limits before enabling public features. No public URL, deployment, domain or live database change is made by this local release.

## Capability boundaries

JSON is validation/repair, not executable code. Runtime and analysis coverage vary by language and supported packages. Static findings and model suggestions can be wrong. Verify output against independent tests. Docker checks are not a full security assessment. Browser-only mode is not a substitute for true execution in the Docker sandbox. Source manifests and report fingerprints detect discrepancies; they do not sign or certify a build.
