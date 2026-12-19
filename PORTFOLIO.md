# CodeGuard AI — Résumé and interview preparation

## Project description

CodeGuard AI is a local-first intelligent coding workspace for learners and developers. It combines explainable static checks, runtime diagnostics, verified repair workflows, nine language toolchains, integrated algorithm/data visualizations and local AI assistance. The implementation uses a browser frontend, FastAPI, Docker and Ollama, and optional Neon-backed authentication and backups. Public hosting has been postponed deliberately.

## Résumé-ready bullets

**CodeGuard AI | Python, FastAPI, TypeScript, React, CodeMirror, Docker, Ollama, Neon**

- Developed a multi-language coding workspace with explainable diagnostics, input/output, guarded code repair, project management, and integrated algorithm visualizations.
- Integrated local Docker toolchains and Ollama Qwen2.5-Coder 3B for AI-assisted debugging, test generation, and project edits, with candidate validation, bounded retry, and Undo.
- Built automated API, browser, packaging, and release checks; the functional release browser-profile suite passed 33 stages with zero failures and four explicitly skipped live-service stages.

Do not claim public hosting, production scale, 100% error detection, or a security certification. Keep the test-profile qualification if using the third bullet.

## 60-second explanation

I wanted a coding environment that did more than point out syntax errors. CodeGuard combines source analysis, execution and repair in one local workspace. It first tries deterministic rules, then can ask a local Ollama model for more complex suggestions. The candidate must be checked before it replaces code, and the user can compare and undo changes. Browser runtimes support fast examples, while Docker supplies native language toolchains for local projects. When output has a supported data format, the same workspace can show a chart or algorithm visualization. I separated mocked service tests from real browser and runtime checks. The project runs on my laptop; cloud backup is optional and public deployment is postponed.

## Interview questions and answers

1. **What problem does CodeGuard solve?** It helps users move from an error message to an explanation, a reviewed repair and a tested result without switching among unrelated tools.
2. **Why is it local-first?** Local editing and execution reduce dependency on remote services. The laptop supplies the local runtime and model. Cloud backup remains opt-in.
3. **What is the architecture?** A browser frontend connects to a loopback FastAPI server, optional Docker Lab and Ollama. Browser storage is the default; Neon can provide optional authentication and backup.
4. **What is static analysis?** Inspecting source without executing it. Python uses AST-based checks and other supported languages use parser/rule-based checks. It cannot detect all input-dependent errors.
5. **How do runtime errors differ?** They arise during a particular execution. The app records observed output and errors; a successful run is limited to the tested input.
6. **Why Docker?** It supplies consistent local compiler/interpreter environments and bounded per-job execution. Restrictions reduce exposure but do not make arbitrary untrusted execution risk-free.
7. **How does AI repair work?** Prefer deterministic edits, request model suggestions when needed, validate exact edits, test the candidate and accept only verified changes. Stop after a bounded retry.
8. **How do you prevent model output from breaking the editor?** Check edit anchors, structure, syntax/build and execution where applicable. Preserve originals, reject stale/failed proposals, and provide Undo.
9. **Why use structured outputs?** A JSON schema constrains the form of the response. Separate validation still checks semantics and expected results; schema validity alone does not prove correctness.
10. **What is JSON support?** JSON is parsed, validated and repaired as data; it is not an executable language.
11. **How do visualizations work?** The UI parses supported output or input into validated data, then renders charts or defined algorithm structures and recorded steps.
12. **What is trace replay?** It records bounded snapshots of actual execution for supported Python/JavaScript programs and lets the user walk through steps. It is not a native debugger for every language.
13. **How are backup conflicts handled?** Backups are scoped to the signed-in user; a revision field detects concurrent updates and avoids silently overwriting a newer copy.
14. **How did you test it?** Static/API contracts, actual browser clicks and fixtures, Docker language tests, live Ollama fixtures, and source integrity checks. Mocked cloud tests are labeled separately.
15. **What is the difference between browser and Docker execution?** Browser runtimes provide selected language subsets with fast, local execution; Docker supports the wider native toolchains and multi-file Lab.
16. **Why postpone deployment?** The project works locally. Providing remote code execution would require additional isolation, authentication, quota and cost review. A public URL is not needed to demonstrate the local application.
17. **What is the biggest limitation?** No analyzer or small model can guarantee all repairs, and successful tests only cover selected cases. Visual and language coverage depend on supported runtimes.
18. **What would you improve next?** Add independent larger test suites, measure actual performance, expand reliable diagnostics, and complete private staging security and account acceptance before exposing remote execution.

## Evidence to show

- GitHub source and README.
- Screenshots of real application states.
- Short local demo video and Windows demonstration checklist.
- The local verification report, with skipped stages intact.
- One valid and one invalid program in different languages on your own laptop.

Explain the architecture in your own words and be prepared to walk through one repair from source to verification.
