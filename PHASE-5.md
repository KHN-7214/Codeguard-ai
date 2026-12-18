# Phase 5 – Interface and local reliability (41–50)

41–46: refine the existing layout directly, no new Figma design. Responsive sizes, preserved light/dark modes, existing width splitter plus editor/input/output sizes, keyboard shortcuts, focus indicators, reduced-motion support, and accessible progress/status.
47–48: cached dependency/build preparation is preserved. Full API regression runs on npm run check; routine startup uses the existing live server self-check including the new asset markers. No measured speedup is claimed; sandbox and Ollama safety limits are unchanged.
49: Start-CodeGuard.ps1 (or Open-CodeGuard.cmd). Clear Docker/port errors; never kills an unrelated process. Use -BrowserOnly for browser tools or -AlternatePort for the existing diagnostic port. Leave the terminal open.
50: test_phase5.py runs actual Chromium checks including a narrow viewport.

Full verification remains Verify-Windows.ps1. Stop a running server before starting verification. No deployment.
