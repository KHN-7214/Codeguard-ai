# Optional backups and hosting

## Steps 82–86 • Local acceptance check

The development database already has schema.sql. Only apply it when provisioning a fresh database with Neon Auth and the Data API. Keep default table grants off. If you change branches or providers, replace the public endpoints in cloud.mjs and hosted.py together. Never bundle database credentials.

1. On Node 24 and Python 3.12 run `npm.cmd run check` then `npm.cmd start`. Use `npm.cmd run lab` instead of start for desktop Docker and Ollama.
2. In a separate browser profile visit http://127.0.0.1:8000/. Save an example project as a guest. Open Settings, register using an email you control, verify the emailed code, then sign in if needed.
3. Check the signed-in email. Upload backup and check version. Change a preference and upload again. Expect version 2 for a new account.
4. In a second empty browser profile sign in, check version and restore. Confirm the saved project and preference survived. Check the first profile detects conflicting updates if the second uploads a newer copy.
5. Sign out. Local work remains visible. Delete backup only if you want to remove that cloud copy. This does not delete the account.

One manual backup per account includes saved snapshots, recent history, Lab draft, activity, practice and preferences. The database limits the JSON to 1,000,000 bytes. Save editor work explicitly. Restore replaces local data. Do not upload credentials or confidential code. A shared browser profile shares local work across accounts.

## Steps 87–91 • Future release checklist

Keep deployment disabled until each service is approved. Creating a Render Blueprint or deploying a Worker can expose a live endpoint. Review quotas and billing first.

- Render uses render.yaml and hosted.py. Keep CG_HOSTED=1. Verify /health returns success and direct access to / without the edge key returns 403. Disable automatic redeploys. Never attach the Docker socket to this service.
- Cloudflare uses edge/wrangler.jsonc. Set CG_ORIGIN to the HTTPS Render origin without a trailing slash. Copy Render's generated CG_EDGE_KEY and CG_AI_KEY into matching Worker secrets. Keep them out of Git and the browser. Add the approved Worker origin to Neon Auth trusted origins and check Data API CORS. Verify signed-in backup and guest access from the actual site.
- Only top-level JS and CSS without queries are cache candidates for 60 seconds. Check API responses have no-store. Test 429 handling for the two per-IP limits. Add independent account budgets and monitoring before opening expensive features. Direct Neon requests bypass the Worker.
- Hosted AI stays disabled until Render has CG_AI_URL set to the Worker HTTPS URL plus /internal/ai. Verify requests without the shared key are rejected. Use a harmless prompt for the first signed-in test. Review generated code manually.
- Execution stays disabled until an isolated runner exists. Use a dedicated disposable Linux host with Docker, the codeguard-lab:1 image and private_runner:app behind a private TLS gateway reachable by the backend. Set an independent random CG_RUNNER_KEY of at least 32 characters on both services and CG_RUNNER_URL on Render to the HTTPS /run endpoint. Only one job runs per process. Review isolation, resource limits, cleanup, ingress and abuse resistance before running untrusted submissions. Do not expose the desktop runner.
- Test guest access, expired tokens, two-account separation, service outages, timeouts, every language, cost limits and rollback in staging. Remove CG_AI_URL and CG_RUNNER_URL to disable remote tools. No hosted deployment or load test is implied by local checks.

## Steps 122–130 • Local release rehearsal

Use a clean review branch checkout with Node 24 and Python 3.12. Save unfinished editor work and download a private JSON backup from Settings first. Stop the local server. Run one of these commands from the repository root in PowerShell.

- `npm.cmd run release:check` refreshes dependencies and rebuilds the frontend. It runs the regression suite, gateway cache tests, overload and recovery checks, and a temporary loopback server using a random port and a disposable edge key. It does not deploy or write to Neon.
- `npm.cmd run release:live` includes the above and exercises all nine language examples, multi-file Python, trace replay and the three model quality cases. Start Docker Desktop with Linux containers and Ollama first. This uses your existing codeguard-lab:1 image and qwen2.5-coder:3b. If either is missing, run `npm.cmd run lab:setup` first. This setup downloads the required components and can take several minutes. Never set hosted credentials for the local checks.

A failed check stops the sequence. Record the first failure and the output of `git rev-parse HEAD`. For the local HTTP benchmark, compare the median and p95 across similar machines. The 100 requests use short Python inputs at concurrency 10. They measure the local web server only. No AI or Docker throughput is implied.

### Limits and failure behavior

- The gateway applies IP limits. Render has a Uvicorn concurrency limit of 64. The backend admits at most three concurrent remote Lab requests per process including identity lookups. Each verified account may have one active job and up to eight admissions in a rolling minute. Total admissions are capped at 120 per process per minute. Failed admitted jobs also count. The runner has its own single-job limit.
- A busy account or runner returns 429. Saturated backend slots return 503. Avoid automatic retries for code submissions. Wait before submitting again. Guest editing and local backups should still work when remote tools are unavailable.
- Counters reset on restart and are independent across instances. Before scaling, use shared quotas and independent provider spending controls. Review dependency warnings, verify real email delivery and cross-account separation, and load-test the isolated runner in approved staging before enabling any public execution.

### Recovery and release decision

1. Before updating, record the previous commit and export your browser backup. Never commit the JSON export.
2. If a regression appears, stop the server and use a separate worktree to inspect the last pre-122 version. Run `git worktree add --detach ../CodeGuard-before-122 cf34fc359d71a81384d3d9b468ae6dafcad003d9` and open that directory. Run `npm.cmd start` and test with a separate browser profile. This leaves your current checkout intact.
3. For a future hosted rollback, first disable remote AI and execution URLs. Restore the previous compatible Worker and Render versions and verify the health endpoint, direct-origin denial and guest access. Keep secrets private. Do not revert database data or schema as part of this code rollback.
4. Public launch remains a separate decision. Local success alone does not validate the deployed gateway, email delivery, managed hosting limits or production isolation.
