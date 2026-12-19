# CodeGuard AI — Windows verification and demonstration

## Before the demonstration

- Start Docker Desktop (Linux engine) and Ollama. Keep the existing model/image; no reinstall is necessary unless missing.
- Stop an old CodeGuard terminal using Ctrl+C if it owns port 8000. Never stop an unrelated process.
- Use the current branch and a clean checkout. Export important browser projects privately.
- Verify once before presenting:

```powershell
cd "$HOME\Documents\GitHub\Codeguard-ai"
git log -1 --oneline
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Verify-Windows.ps1 -LiveAI
```

- Read the resulting report. If a stage fails, identify its name from `reports/phase10-verification.json`. Do not repeatedly reinstall or claim skipped stages passed.
- Keep the opened terminal running. For daily use, start with Start-CodeGuard.ps1. Browser-only mode is available with -BrowserOnly when Docker is not available, with reduced execution coverage.

## 2–3 minute live demo

| Time | Action | Expected result |
| --- | --- | --- |
| 0:00 | Open Home, then Workspace | Local app at 127.0.0.1:8000 |
| 0:15 | Select Python; paste the broken example below and Analyze/Run | Division-by-zero diagnostic in Results and error in Output |
| 0:40 | Click Fix errors and review the changed source | Available deterministic guard repair, then successful run for the example |
| 1:05 | Replace with the input example and enter 21 | Output 42 |
| 1:20 | Choose JSON, paste the graph example, Validate and step the visualization | Shortest path distance 5 |
| 1:50 | Open Project Lab; show a small second file and project tools | Multi-file editor; only demonstrate Docker/AI if live services are verified |
| 2:20 | Show optional editor recovery, local export and guest access | Saved/exported user work, no login required |

Broken Python:

```python
a = 10
b = 0
print(a / b)
```

Valid input example:

```python
n = int(input())
print(n * 2)
```

Graph visualization input (JSON validation, not execution):

```json
{
  "visualization": "dijkstra",
  "data": {
    "nodes": ["A", "B", "C", "D"],
    "edges": [["A","B",2],["A","C",6],["B","C",2],["C","D",1],["B","D",7]],
    "start": "A",
    "target": "D"
  }
}
```

## Final acceptance checklist

- [ ] Latest Windows report matches the source and shell; required stages passed.
- [ ] All nine language fixtures run and invalid examples are caught.
- [ ] JSON validates and repair remains distinct from code execution.
- [ ] Tested deterministic and AI repairs preserve original on failure; Undo works.
- [ ] Console accepts input and shows output, errors and supported visualizations.
- [ ] Project save/export and recovery work in a disposable browser profile.
- [ ] No private code, passwords, email or credentials in the recording.
- [ ] No claims about hosted URLs, live multi-account validation or security certification unless separately verified.

## Troubleshooting

If localhost refuses the connection, open PowerShell, launch Start-CodeGuard.ps1 and keep it open. Docker may be idle without running containers; transient Lab jobs are removed on completion. If the server reports port 8000 in use, inspect the listener and only stop the existing CodeGuard terminal. A missing Ollama model is a separate dependency issue. No public deployment is required for a laptop demonstration.
