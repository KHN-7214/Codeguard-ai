# Codeguard-ai
A multilingual intelligent code review, debugging, optimization and problem-solving platform.

## Run locally on Windows

Open the repository folder in VS Code. In Terminal > New Terminal run:

    .\start.cmd

The script creates a Python virtual environment, installs dependencies, tests the service and starts it on http://127.0.0.1:8000. Use Python 3.12. Press Ctrl+C to stop.

## Manual setup on macOS or Linux

    python3 -m venv .venv
    .venv/bin/python -m pip install -r requirements.txt
    .venv/bin/python test_api.py
    .venv/bin/python -m uvicorn api:app --host 127.0.0.1 --port 8000

## First review

Choose Python in Workspace. Replace the example with this function and click Run Python checks.

    def add_item(item, items=[]):
        items.append(item)
        return items

Expect a shared mutable default warning on line 1. Python creates the default list once. Make a new list for each call that omits items.

    def add_item(item, items=None):
        if items is None:
            items = []
        items.append(item)
        return items

Run Python checks again. This warning should disappear.

## Scope

This starter uses plain JavaScript and FastAPI. Analyze code runs browser heuristics. Run Python checks parses up to 100 KB with Python's AST and compiler without running the submitted program. Results can miss bugs. Projects are single-file browser snapshots. History lasts for this page session. Avoid storing sensitive code on shared machines. Use localhost only. Public deployment, authentication, hosted storage, model integration and isolated execution are future work.
