<div align="center">

# Resume Tailor

**Paste your whole career once. Get a resume tailored to every job — on your own machine.**

A local-first desktop app that takes an unfiltered *master resume* and a job description,
and produces a clean, tailored resume that keeps only what that company cares about —
without inventing a single skill, dropping a single metric, or sending your data anywhere.

![Electron](https://img.shields.io/badge/Electron-42-47848F?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![LangGraph](https://img.shields.io/badge/LangGraph.js-pipeline-1C3C3C)
![Ollama](https://img.shields.io/badge/Ollama-local%20LLM-000000)
![License](https://img.shields.io/badge/license-MIT-green)

</div>

---

## The problem

You know Java **and** TypeScript. Company A only wants Java; Company B only wants
TypeScript. You either keep one bloated resume that fits nobody, or you hand-edit a copy
for every application and slowly lose track of which version said what.

Resume Tailor keeps **one** master document with everything in it, and generates the
right subset for each application in about a minute.

## What makes it different

Asking a language model to "tailor my resume" usually gets you a resume that is
*shorter* — and also reworded, padded with skills you never listed, and missing the
numbers that made it strong. Resume Tailor treats the model as an unreliable editor
and wraps it in code that checks its work:

| Guarantee | How it's enforced |
| --- | --- |
| **Your headings stay your headings** | Sections are detected first, then each one is tailored independently and reassembled in the original order. |
| **No invented skills** | The prompt forbids it, and every section is edited in isolation so the model never sees content it could borrow from elsewhere. |
| **Metrics are sacred** | Numbers like `40%`, `50K+`, `12 REST APIs` are compared before and after formatting. If any vanish you get a visible warning. |
| **Excluded tech really disappears** | Technologies the job explicitly doesn't want are removed from bullets *in code* after the model runs, so a model that "forgets" can't leak them back. Handles `C++`, `C#`, `.NET` correctly. |
| **The summary is never reworded** | If the formatter paraphrases your summary, the original wording is restored. |
| **Short lists don't get lost** | Certifications and languages the formatter drops are re-injected. |
| **Formatting can't eat content** | If the formatting pass removes more than 15% of the text, its output is discarded in favour of the tailored draft. |
| **100% local** | Runs against Ollama on `localhost`. No accounts, no API keys, no telemetry. |

## How it works

The tailoring is a five-node [LangGraph.js](https://langchain-ai.github.io/langgraphjs/)
pipeline running in Electron's main process:

```mermaid
flowchart LR
    A[Master resume] --> N1
    B[Job description] --> N2
    N1["1 · Detect headings<br/><sub>JSON mode</sub>"] --> N2["2 · Parse requirements<br/><sub>required / preferred / excluded</sub>"]
    N2 --> N3["3 · Tailor each section<br/><sub>one call per heading</sub>"]
    N3 --> N4["4 · Assemble"]
    N4 --> N5["5 · Format"]
    N5 --> G{{"Code guards<br/><sub>metrics · exclusions · summary · lists</sub>"}}
    G --> O[Tailored resume]
```

1. **Detect headings** — the model lists the section headings exactly as written. Any
   heading that doesn't literally occur in your resume is discarded.
2. **Parse requirements** — the job post is reduced to required skills, preferred skills,
   explicit exclusions, required experience, the role and the industry.
3. **Tailor each section** — every section is sliced out of the master resume *in code* and
   edited on its own with the parsed requirements as context. Excluded technologies are
   then stripped from bullets deterministically.
4. **Assemble** — sections are joined in the original order.
5. **Format** — a temperature-0 pass normalises bullets, spacing and job/project lines.
   Then the deterministic guards in [`electron/postprocess.ts`](electron/postprocess.ts)
   repair anything the formatter broke.

The UI shows live progress for every step, including which section is being tailored.

## Features

- **Sessions** — one per application (e.g. *"Google – SWE L4"*), saved locally and restored on launch.
- **Autosave** — inputs are saved as you type.
- **Live progress** — step-by-step status while the pipeline runs.
- **Copy or save** — copy to clipboard or save as `.txt`.
- **Settings** — point it at any Ollama URL and any installed model, with a built-in connection test.
- **Hardened Electron** — context isolation, sandboxed preload, no Node in the renderer,
  navigation and pop-ups locked down.

## Getting started

### 1. Install Ollama and a model

Download Ollama from [ollama.com/download](https://ollama.com/download), then:

```bash
ollama pull llama3.1
```

On Windows and macOS Ollama runs in the tray after installation. On Linux run
`ollama serve`. Check it's up by opening <http://localhost:11434> — you should see
*"Ollama is running"*.

> Any instruction-following model works and can be picked in **Settings**. `llama3.1` (8B)
> is the tested default and runs comfortably on a GPU with 8 GB of VRAM.

### 2. Run the app

Requires Node.js 20+.

```bash
git clone https://github.com/Aryapatel-007/TailorResume.git
cd TailorResume
npm install
npm run dev
```

### 3. Use it

1. Click **New** and name the session after the job you're applying to.
2. Paste your **master resume** — everything, unfiltered.
3. Paste the **job description**.
4. Click **Generate Resume** and watch the pipeline work.
5. Copy the result or save it as a text file.

## Building an installer

```bash
npm run dist
```

Produces an NSIS installer for Windows in `release/` (DMG on macOS, AppImage on Linux).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server + Electron with hot reload |
| `npm start` | Production build, then launch it |
| `npm run build` | Build renderer (`dist/`) and main process (`electron/dist/`) |
| `npm run dist` | Build and package an installer |
| `npm test` | Unit tests for the deterministic post-processing guards |

## Configuration

Settings are stored per user and edited from the gear icon. Defaults can also be set with
environment variables:

| Variable | Default |
| --- | --- |
| `OLLAMA_HOST` | `http://localhost:11434` |
| `RESUME_TAILOR_MODEL` | `llama3.1` |

## Project structure

```
electron/
  main.ts          window, IPC handlers, session + settings storage
  preload.ts       the only bridge between renderer and main (contextBridge)
  llmChain.ts      the five-node LangGraph pipeline and its prompts
  postprocess.ts   deterministic guards (pure, unit-tested)
  ollama.ts        Ollama client, connection + model checks
src/
  App.tsx          state, generation flow
  components/      Sidebar, TopBar, InputPanel, OutputBox, modals
  lib/ipcBridge.ts typed wrappers over window.electronAPI
tests/             node:test suite for postprocess.ts
```

## Tips for best results

- Use clear section headings on their own line (`EXPERIENCE`, `PROJECTS`, `SKILLS`, …).
- Put project technologies in the title line: `Inventory System (Java, Spring Boot)`.
- Paste the *whole* job description — "nice to have" and "not required" sections matter.
- Always read the result before sending it. The guards make mistakes rare, not impossible.

## License

MIT © Arya Patel
