# Codeguard-ai
A multilingual intelligent code review, debugging, optimization and problem-solving platform.

## Phase 2 • Local workspace

Use Node.js 22 LTS or newer with npm, and Python 3.12. In the repository folder on Windows run:

    .\start.cmd

This installs locked JS dependencies, builds the React results panel, prepares Python, runs backend tests and starts http://127.0.0.1:8000. Stop with Ctrl+C. Restart after changing TypeScript. On macOS/Linux use:

    npm ci
    npm run build
    python3 -m venv .venv
    .venv/bin/python -m pip install -r requirements.txt
    .venv/bin/python test_api.py
    .venv/bin/python -m uvicorn api:app --port 8000

Choose Python and try this example with Analyze Python:

    def calculate(a, b):
        return a / 0

Expect Python API · complete and a Zero divisor warning on line 2. Change 0 to b and repeat. This removes the literal zero warning. Callers can still pass zero.

The React and TypeScript results panel works alongside the original JavaScript editor. Python uses the local FastAPI parser with a 100 KB limit. Other languages use browser rules. Neither executes submissions. Checks can miss bugs. History is session-only and saved snapshots are local to this browser origin. Keep this development server on localhost.

## Editor and batch review

CodeMirror provides completion (Ctrl + Space), folding, indentation and find/replace (Ctrl + F). Press Escape then Tab to move keyboard focus out of the editor. Ctrl + Enter runs the selected analyzer. The React review panel explains each diagnosis. Fix all applies available error and warning suggestions across filters, skipping conflicting edits and missing inputs. Review previews first. Suggestions can change behavior, especially JavaScript equality and scope. Info changes remain optional. Use Review changes to read explanations after applying a batch. The editor Undo button reverses the batch in one step and reruns analysis. Python parsing may report only the first syntax error until it is corrected.
