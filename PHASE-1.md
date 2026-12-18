# Phase 1 — Advanced debugging and AI reliability (steps 2–10)

Use the existing local Windows launcher and Verify-Windows.ps1. Docker Desktop and the installed local Ollama model are required for the corresponding features.

- **2:** Check build performs a compiler or syntax check without executing code. JSON uses validation.
- **3:** Open Test cases & recorded debugger in the Workspace. Enter a JSON array containing input and expected strings and click Run test cases.
- **4:** Enable Require these reviewed test cases before applying automatic repairs. Fix errors now also checks every reviewed case before replacing code. Undo and Compare remain available.
- **5–7:** Record Python or JavaScript execution in Docker. Replay previous/next events, filter sampled variables by name, inspect stack and memory estimates, and jump to recorded source lines. Replay breakpoints stop playback; they are not live process breakpoints. Other languages retain compiler/runtime diagnostics.
- **8:** Complexity estimates explicitly label time and auxiliary space. Each case reports actual elapsed time and, when available, program time and peak child RSS. These observations are not a proof of Big O.
- **9:** Describe the intended behavior and click Suggest cases with AI. Review every expected answer independently.
- **10:** Local verification includes actual clicks for each executable language and JSON validation, original analyzer and repair regressions, guarded test-backed repair retries and recorded traces.

Example Python program: read an integer and print twice its value.

```python
n = int(input())
print(n * 2)
```

Cases:

```json
[
  {"input":"0","expected":"0"},
  {"input":"7","expected":"14"},
  {"input":"-3","expected":"-6"}
]
```

The suite ignores a single final newline and normalizes CRLF; other whitespace must match. It accepts up to six cases with 4096 characters per input and expected result. Python/JavaScript/TypeScript cases use the browser runtime; other executable languages use Docker. TypeScript syntax transpilation alone is not type checking, so use Check build as well. The recorded debugger uses CPython/Node in Docker; Node uses its own standard input APIs. AI repairs and generated cases are bounded and cannot guarantee correctness for every program.
