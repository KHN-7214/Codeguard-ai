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
