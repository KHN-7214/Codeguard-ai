# Phase 2 — AI programming assistant (steps 11–20)

Open Project Lab. Select the entry file, supply input and describe your problem in the question box.

- **11–12:** Solve problem returns a proposed solution; labeled complete generated code can be saved or added as a new file. Set its entry point and verify using known outputs.
- **13:** Compare approaches asks for different algorithms, cost estimates, tradeoffs and one recommended implementation.
- **14–16:** Existing Optimize with AI, Translate and local contextual chat remain available. Run both versions compares one input in the isolated runner. Use multiple project cases for stronger checks.
- **17:** In Project verification & security review, enter independently reviewed test cases and describe the bug. Suggest & verify project repair asks for bounded exact line edits across the supplied files. A successful build and every case are required before Apply verified edits becomes available. The changes can be inspected and undone.
- **18–19:** Audit project performs bounded static dependency checks and flags sensitive APIs with file and line references. Check project build uses the real compiler/syntax checker. Run project cases checks behavior. Static findings are review hints, including possible unresolved external dependencies, not proof of vulnerability or a guarantee of security.
- **20:** Offline tests validate the model's response schema, exercise the multi-file edit workflow with a simulated model response and use a real trusted Python program for verification. Use the live Ollama tools locally to evaluate actual generated suggestions.

New project verification tools are local-only. Existing optional login and hosted features are preserved; no public deployment is performed. Source code is treated as data, and new AI edits never run outside the isolated runner.
