# Phase 6 – Accounts, backup and security (51–60)

51–54: preserve the existing optional Neon account, manual cloud backup and opt-in automatic uploads. Version 2 backups add pane sizes and Project Lab versions; legacy backups remain readable. The existing revision checks protect against conflicts. No Neon schema changes.
55: download JSON, inspect restore confirmation, restore saved data.
56: edge caps now count actual request bytes even when Content-Length is absent. Missing or broken rate limiter fails closed.
57: audit existing Docker flags (non-root, network disabled, read-only root, no capabilities, resource limits); no changes weakening sandbox limits. This is not independent penetration testing or a guarantee of isolation.
58: Settings → Local workspace privacy → Clear local workspace data. Requires confirmation; export first. Close other CodeGuard tabs. Only CodeGuard's listed saved keys are removed; sign-in and cloud backup remain separate.
59–60: backup-tests.mjs (pure tests), test_phase6.py (real local browser with Neon network blocked), test_cloud.py and test_capacity.py (mock hosted identities/services), edge/test.mjs (mock gateway). Run Verify-Windows.ps1 locally for Docker.
 
Optional live account verification: use a disposable test account, not an existing production account or valuable workspace. Sign in from Settings, upload a small test backup, check revision, download it and restore it in a separate tab after exporting your existing local data; sign out and verify guest tools remain available. This manual test is not performed automatically. No database writes, schema modifications or hosted deployment were performed during this phase.
