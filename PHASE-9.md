# Phase 9 — Source release and safe updates (81–90)

81–83. Source manifest and local ZIP exporter using only explicitly listed regular files in the current Git commit. No local .env files, browser data, dependencies, database exports, compiled bundles or untracked edits.
84–85. Per-file SHA-256 manifest; verify existing source ZIP without extracting it. Reject duplicate, unsafe or altered entries. Integrity verification is not a signature or an assurance that committed source contains no secrets.
86–87. Safe updater: clean checkout, approved branch, explicit fast-forward only, no force or reset. Writes a private recovery record in reports.
88–89. Separate worktree recovery guidance and portable fresh setup. No release publishing.
90. Real temporary Git/archive regression checks.

From a clean committed repository with the existing Python environment:

    powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Export-CodeGuard.ps1

The ZIP appears in dist, named by commit. Extract to a new folder and use Open-CodeGuard.cmd / Start-CodeGuard.ps1. Dependencies and Docker image are prepared separately; installation may need internet. Verify an existing ZIP using -VerifyArchive followed by its path. No archive is uploaded.

For future updates:

    powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Update-CodeGuard.ps1

Optional -Commit accepts an exact commit reachable from the approved branch. It refuses divergent commits and changes in the checkout. The updater records the before/target/after SHA in reports. Stop your server first. If a regression appears, export your browser data and inspect an earlier version in a separate directory:

    git worktree add --detach ../CodeGuard-review <recorded-before-commit>

Replace the placeholder with the recorded SHA. Test the worktree with a separate browser profile or existing alternate-port launcher; do not force reset your main checkout. Reports and private backups are not included in a release package.
