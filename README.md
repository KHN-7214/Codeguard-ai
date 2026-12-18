# CodeGuard AI

**Current local release candidate:** [Final release guide (steps 91–100)](PHASE-10.md). Start normally with
`Start-CodeGuard.ps1`; use `Verify-Windows.ps1` for the selected full verification.
Read the report in `reports/phase10-verification.json` for real, mocked and skipped
checks. No deployment is performed. Optional account services, local Docker and
Ollama require their own verification; later sections include historical milestones.

**Supported workspace languages:** Python, JavaScript, TypeScript, C, C++, Java, C#, Go and PHP, plus JSON validation and repair. Browser-only execution supports subsets of selected languages; full language execution requires the local Docker Lab. Ollama is optional for AI-assisted features. Keep code execution on loopback.


See [Workspace recovery and examples](PHASE-8.md), [Source export and safe updates](PHASE-9.md), and [Optional backups and hosting](HOSTING.md) for steps 82–91, service boundaries and release checks.
## Local startup and browser checks

On Windows run `npm.cmd run lab -- --open` for Project Lab or `npm.cmd start -- --open` for basic editing. The launcher binds to loopback, checks the health response, homepage and required bundles, then asks the default browser to open. Keep the terminal running. Ctrl+C stops the service. A verification command such as `npm.cmd run check` exits on completion.

If the browser reports a refused connection, look for **CodeGuard ready** in the running terminal. From a second PowerShell terminal run `Invoke-RestMethod http://127.0.0.1:8000/health`. If startup reports a port conflict, check `Get-NetTCPConnection -LocalPort 8000 -State Listen` before stopping any previous CodeGuard process. Leave unrelated services alone.

The startup smoke check runs on a temporary loopback port during `npm.cmd run check`. For the optional end-to-end suite, keep the local server running on port 8000. In a second terminal with a Python environment active, run the following commands.

```powershell
python -m pip install playwright
python -m playwright install chromium firefox webkit
python test_browser.py chromium firefox webkit
```

These checks use disposable browser contexts with Neon requests blocked. They cover example editing, guest project save and reopen, analysis, focus mode, Project Lab and seven screens at three widths. They do not certify live accounts, AI, remote execution or native devices. See [the preview privacy and usage draft](PREVIEW.md).

## Run the complete local workspace

Install Node.js 24 with npm and Python 3.12. Open the folder containing package.json in VS Code. If you downloaded a ZIP, extract it first.

Press **Ctrl+Shift+B** or run `npm start` in the terminal. On Windows you can also use `npm.cmd start` or `.\start.cmd`. Open http://127.0.0.1:8000/ when Uvicorn starts. Stop the server with Ctrl+C.

The first start needs internet to install packages. Later starts reuse dependencies and compiled files when the inputs match. Restart after editing TypeScript. Keep using the same browser and local address to access saved projects.

### Development commands

| Command | Function |
| --- | --- |
| npm start | Prepare dependencies, build, check the API and start locally |
| npm run check | Prepare the project and run API, review, runner and visualizer checks |
| npm run update:start | Fast-forward a clean phase-2/review-panel checkout from origin and start |
| npm run repair | Reinstall packages, rebuild and launch |

These commands are also available in **Terminal → Run Task**. On Windows replace npm with npm.cmd if PowerShell blocks npm.ps1. ZIP copies work without Git except for the update command. Keep your own edits committed or backed up before updating.

### Try the analyzer

Choose Python and try this example with Analyze Python:

    def calculate(a, b):
        return a / 0

Expect Python API · complete and a Zero divisor warning on line 2. Change 0 to b and repeat. This removes the literal zero warning. Callers can still pass zero.

The React and TypeScript results panel works alongside the original JavaScript editor. Python uses the local FastAPI parser with a 100 KB limit. Other languages use browser rules. Neither executes submissions. Checks can miss bugs. History is session-only and saved snapshots are local to this browser origin. Keep this development server on localhost.

## Editor and batch review

CodeMirror provides completion (Ctrl + Space), folding, indentation and find/replace (Ctrl + F). Press Escape then Tab to move keyboard focus out of the editor. Ctrl + Enter runs the selected analyzer. The React review panel explains each diagnosis. Fix all applies available error and warning suggestions across filters, skipping conflicting edits and missing inputs. Review previews first. Suggestions can change behavior, especially JavaScript equality and scope. Info changes remain optional. Use Review changes to read explanations after applying a batch. The editor Undo button reverses the batch in one step and reruns analysis. Python parsing may report only the first syntax error until it is corrected.

## Phase 2.4 — Review and formatting

JavaScript and TypeScript use Babel syntax parsing and local rules, without running the program or checking types. Console output is never targeted for removal. Use Compare beside Fix all to inspect proposed edits. Scope and equality changes can affect behavior. Check tests after applying them. The comparison highlights different line positions, so inserting lines may highlight unchanged code below.

Format loads a local Prettier bundle for JavaScript, TypeScript or JSON. Review the preview before applying. Undo restores the previous document. Python uses the local parser and includes checks for unreachable statements, silent exception handlers and zero range steps. Other languages have basic checks only. Run npm test and python test_api.py for regression checks.

## Guest access

Open Workspace directly without signing in. All editor, analyzer, formatting, fix, download and local project features must remain available to guests. When local storage is unavailable, projects and preferences last only for this page session. Download code before leaving. Optional Neon accounts support explicit cloud backup and opt-in automatic backup. Guest mode does not require an account; signing out leaves the local copy intact.

## JavaScript console

Open Workspace, select JavaScript, click Console and provide one line per prompt() or readline(). Run JS executes the current script in a new QuickJS WebAssembly VM inside a dedicated module worker. Analyze never executes it. Stop cancels a run. The console shows output at completion. The last line below prints 20 for inputs 8 and 12.

    const a = Number(readline())
    const b = Number(readline())
    console.log(a + b)

The VM exposes no browser DOM, network, Node, timers or module imports. Use synchronous scripts. No automatic package installation. Limits are 100 KB source, 131,072 input characters, 262,144 output characters, a 16 MiB VM allocation limit and a 2 second interrupt deadline. A 5 second worker deadline includes startup. VM limits do not cover all browser memory. This is a local development tool, not a guarantee of isolation against hostile scripts. Only run code you trust.

After npm run build, use npm run test:runner to test the bundled runner. Python, C and C++ also support subset execution. TypeScript also has a browser runtime. Full local execution and compile checks for the nine executable languages use the Docker Lab when needed. JSON is validation/repair only.


## Python and data console

Select Python and click Run Python. The local runner uses Skulpt (a subset of Python 3) inside QuickJS WebAssembly. This differs from the CPython static analyzer. Use basic scripts and input(), with one line per input. Desktop packages such as pandas, matplotlib and NumPy are unavailable. Python has a 32 MiB VM limit, a 2 second deadline including interpreter initialization, and the same 5 second worker timeout as JavaScript. Run only trusted scripts.

    print("Day,Sales")
    for i in range(1, 5):
        print(str(i) + "," + str(i*i))

Open Table or Chart and choose Output. Select Day for X and Sales for Y. Bar, line, scatter and pie charts are available. Choose Expand for more space. Input data can also be visualized directly. Load data reads UTF-8 TXT, CSV, TSV or JSON up to 256 KiB and 131,072 UTF-16 code units. JavaScript readAll() reads the entire input. Python input() reads a single line.

Print one consistent CSV, TSV or JSON dataset without extra messages. A nonnumeric first row followed by numeric data is inferred as a header. Table and chart previews show the first 250 rows and support up to 50 columns. Copy and Download use the captured text output, including runtime errors. Elapsed time includes worker startup. Very large results are truncated with a notice.

## C and C++ classroom programs

Choose C or C++, then Load example and confirm replacing the editor and input. Run C or Run C++ with the supplied input 10 20. The sum is 30 and product is 200. Change Input and run again to try other integers. Use whitespace between numeric inputs and supply all requested values before running. Stop cancels a run. No sign-in or compiler installation is required.

Both modes use JSCPP inside QuickJS WebAssembly in a disposable worker. C mode supports C-style programs within the interpreter's C++ subset, not a separate standards-compliant C compiler. Programs need a no-argument int main. The runner adapts main(void), std::cin, std::cout, std::endl and implicit return zero in a temporary copy. The editor and downloaded file are unchanged. Supported examples include basic arithmetic, loops, arrays and some stdio.h and iostream operations.

Expect differences from GCC, especially with strings, complex pointers, numeric conversions, incomplete input, large programs, templates and unavailable headers such as vector. Check results with a native compiler for coursework. No system file access or linked external libraries. The worker uses a 32 MiB guest heap, a two-second execution deadline and a five-second total worker timeout. Use trusted snippets only. Analyze remains a separate basic static check.

## Retry without restarting

Open Console or select Edit input. Change values, then click Run again or press Ctrl + Enter in the input box. This reruns the same editor contents without reloading the page. C and C++ read the full input before running. For missing input, the console returns focus to the input field.

On localhost with cross-origin isolation, Python input() and JavaScript prompt()/readline() support Ask for more input during a run. It defaults on for Python and off for JavaScript so existing read-until-EOF loops still finish. After prefilled lines run out, enter a line and press Enter, or choose End input. The two-second execution timer pauses while waiting. A prompt expires after two minutes. Limits are 100 prompts and 4,096 characters per response, subject to the total input cap. Responses are for that run only. Where the option is unavailable, prefill input and use Run again.

## Algorithm visualizer

Open #visualizer and choose one of ten built-in examples. Edit the data, then use Play, Back, Next or the timeline. No account is required. The screen illustrates the built-in algorithms independently of the workspace editor.

- Sorts and trees accept up to 18 integers from −999 to 999. Binary trees fill by level. BST duplicates go right.
- For a stack, queue or linked list, enter numbers to add and a standalone minus sign to remove. Lists append at the tail and remove at the head.
- Enter an undirected graph as A-B:4, A-C:2, B-D. Use up to 10 nodes and 14 edges. BFS and DFS visit reachable nodes in input neighbor order, ignoring weights.

Run `node visual-tests.mjs` with Node 24 to check algorithm traces.

## Project Lab (optional, local development only)

The standard workspace also runs single-file TypeScript through TypeScript transpilation and QuickJS. Use readline() for input there. That mode catches syntax errors without type checking or module imports.

For multi-file execution and local AI use Node 24, Python 3.12, Docker Desktop in Linux container mode and Ollama. Start both desktop services. Expect a multi-gigabyte download. No cloud credentials are needed.

1. Run `npm.cmd run lab:setup` from the project folder. It runs standard checks, builds codeguard-lab:1, downloads qwen2.5-coder:3b and runs real smoke tests in nine languages, a Python trace and three AI requests. It does not launch CodeGuard. A model response check does not verify answer correctness.
2. When ready, run `npm.cmd run lab` and open http://127.0.0.1:8000/#workspace. Normal startup leaves the local tools API disabled. Never expose this development server publicly. Run only trusted programs.
3. Select a language and open Project Lab. It copies the editor once. Add files, select an entry file and enter standard input. Run project uses full toolchains and standard input, unlike the browser console. Use Node standard input APIs for JavaScript and TypeScript in the lab. Use Main.java for public class Main. C and C++ compile all corresponding source files, Go runs files in the entry directory, and C# compiles against the .NET 8 framework. Use simple paths such as src/helper.py. Java uses the default package. Only installed libraries are supported. JSON is data.
4. File tabs remember cursor positions while switching. When session storage is available, the Lab saves files, selected tab and entry point across refreshes in the same browser tab. Reopen Project Lab to recover. Input, prompts and results are excluded. Download project before closing the tab. The Lab supports a project of up to 16 files, with a 128 KB request limit. Open project restores the saved JSON. The runner has no network or host file mounts, a 45 second timeout including compilation, a 768 MiB memory cap and a 64 KiB normal output preview. Resource limits can prevent larger projects from running.
5. Trace code records up to 200 Python or JavaScript entry-file events. Set comma-separated line numbers to pause playback. Python reports a shallow size for sampled locals. JavaScript reports Node heap usage at executable lines within the first 500 instrumented lines. These estimates are not comparable. The last eight entry-file call frames are shown. Python stops at the trace limit and JavaScript continues without recording.
6. Debug with AI and Estimate complexity send project files and your question to local Ollama. Solve problem uses the question and selected language. Input is limited to 5,500 characters of serialized model context. Do not include secrets. Answers are advisory and never applied automatically. Complexity is an estimate, not a benchmark.

For repeated checks after setup use `.\.venv\Scripts\python.exe lab_checks.py --live` in PowerShell. If setup fails, verify `docker info` and `ollama list` then rerun setup. Standard workspace features can still be used independently.

## Practice and project tools

- In Project Lab open Templates, algorithms & challenges and choose Python · Challenges. Filter by topic or difficulty. Submit checks four input/output cases per exercise. Results assess sample behavior only. The Practice panel tracks attempts, best scores, solved exercises and pass rate in the browser when storage is available. It stores no solution code.
- Add a folder by creating its first file. Move folder changes paths for the selected folder and descendants. Update imports manually. Open JSON / ZIP accepts up to 16 UTF-8 files and four folder levels with simple identifier names. ZIP contents are capped at 128 KB. Download ZIP exports source files, excluding inputs and version history.
- Save version keeps up to ten project snapshots across projects in this tab. Restore saves the current files before switching. Download projects before closing the tab.
- In the workspace, Ctrl+Space requests completions. Type a keyword such as for to find a snippet. Ctrl+K opens commands. Alt+Shift+L opens Project Lab, Alt+Shift+I reindents the file, Alt+Shift+F formats supported languages or reindents others, and Alt+Shift+G opens Find. Check indentation-sensitive code after changes.
- Rebuild the Docker image after updating lab_guest.py. With the project virtual environment, run python test_studio.py --docker for ZIP, folder and trace checks. The default test mode runs only fixed examples locally on Linux.

## AI, performance and visualizations

- Project Lab → Local AI assistant uses Ollama on this machine. Ask AI sends the current files and up to three short recent turns. Clear chat or close the Lab to discard the conversation. Large projects may exceed the 5,500-character request limit. Review generated translations, documentation and tests before downloading the first code block. Nothing runs automatically.
- Run project shows final command elapsed time and the largest child peak resident memory reported by Linux, including build processes. Startup is included and Go runs through go run. These figures are not isolated algorithm benchmarks.
- Python and JavaScript replay shows a clickable line timeline and relative bars for numeric locals, normalized per step. Non-numeric values remain in the text panel.
- The visualizer compares actual comparisons and swaps for five sorts on the same input. The four growth curves show mathematical functions, not timings.
- Run python test_features.py --docker --live with the project virtual environment to check the updated image and Ollama responses. A response does not establish semantic correctness.
