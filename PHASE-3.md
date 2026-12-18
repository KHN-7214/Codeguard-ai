# Phase 3 — Integrated visual outputs (steps 21–30)

Use the Visual data tab in the existing console. It reads Input or Output. Explicit JSON descriptors printed by any supported language open automatically on successful execution; JSON documents can also be validated directly. Existing Chart, Table, Algorithms and raw Output are preserved.

The descriptor format is `{"visualization":"TYPE","data": ...}`. An alternate format is a line beginning with `@viz TYPE` followed by JSON data.

| Steps | Types |
|---|---|
| 21–22 | automatic descriptor selection; existing charts/tables plus histogram, scatter, line and descriptive statistics |
| 23 | array, stack, queue, linked-list |
| 24 | binary-tree, bst, avl, heap, graph |
| 25 | bubble-sort, insertion-sort, linear-search, binary-search; existing sorts remain available |
| 26 | matrix, lcs |
| 27 | recursion (emitted stack snapshots), fibonacci (computed recursion tree) |
| 28 | bfs, dfs, dijkstra |
| 29 | line/scatter use sampled mathematical points; statistics and histogram use numerical arrays |
| 30 | bounded invalid-data checks, algorithm invariants, actual browser playback and PNG/JSON export |

Examples usable in the JSON editor or printed as JSON by any runtime:

```json
{"visualization":"avl","data":[30,20,10,25]}
```

```json
{"visualization":"dijkstra","data":{"nodes":["A","B","C"],"edges":[["A","B",2],["B","C",3]],"start":"A","target":"C"}}
```

```json
{"visualization":"lcs","data":{"a":"ABCBDAB","b":"BDCABA"}}
```

```python
points = [[x, x*x] for x in range(-5, 6)]
print('{"visualization":"line","data":' + str(points) + '}')
```

Use the step controls to replay and Save PNG or Export data. Algorithm replays are independently computed from the emitted values. They do not infer internal user-program events. To show actual user-program states, emit a numeric matrix, graph, data values or call-stack snapshots explicitly.

For additional live model smoke tests after stopping the server, leave Docker Desktop and Ollama running and execute `.venv\Scripts\python.exe live_ai_phases.py` in PowerShell. This verifies new generated test cases, a multi-file repair and a recommended algorithm against fixed independent examples. It retries a failed check once and reports failure if the second attempt fails. These checks use live Ollama and Docker and do not alter project files.
