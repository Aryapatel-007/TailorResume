# Resume Tailor AI

Resume Tailor is a powerful, locally-run AI desktop application designed to deterministically tailor your master resume to specific job requirements. It leverages a LangGraph pipeline running on local LLMs (via Ollama) to automatically filter, rephrase, and rebuild your resume without inventing facts or dropping critical metrics.

## Features

- **Local & Private:** Runs entirely on your local machine using Ollama. No data is sent to the cloud.
- **Smart Filtering:** Aggressively removes irrelevant skills, experiences, and projects based on the target job description.
- **Deterministic Formatting:** Strictly preserves numbers, metrics, and bullet point structure. Prevents LLM hallucinations using rigid code-level watchdogs.
- **Role Pivoting:** Effortlessly pivot a backend-heavy resume to a frontend role (or vice versa) by surgically excluding mismatched technologies.
- **Clean UI:** Built with Electron, React, and Tailwind CSS for a seamless desktop experience.

## Ollama Setup & Model Guide

This application relies entirely on **Ollama** and the **Llama 3.1** model to perform its intelligent resume processing locally. You must install Ollama and download the model before running the app.

### 1. Install Ollama
Download and install the Ollama application for your operating system:
- **Windows / macOS / Linux**: [Download Ollama here](https://ollama.com/download)

### 2. Download the Model
Once Ollama is installed, open your terminal (Command Prompt, PowerShell, or Terminal) and run the following command to download the required `llama3.1` model (approx. 4.7 GB):
```bash
ollama pull llama3.1
```
*Note: Depending on your internet speed, this download may take a few minutes. The app strictly requires this specific model version to function correctly.*

### 3. Start the Local Server
For the app to communicate with the AI, the Ollama background server must be running. 
- **Windows/macOS**: Ollama usually runs silently in your system tray/menu bar once you open the application.
- **Linux**: You may need to run `ollama serve` in a dedicated terminal window.

To verify that it's running, open your browser and navigate to `http://localhost:11434`. You should see the message: `Ollama is running`.

## Prerequisites summary
- Node.js (v16 or higher)
- Ollama installed and running
- `llama3.1` model downloaded

## Installation

1. Clone this repository:
   ```bash
   git clone https://github.com/Aryapatel-007/TailorResume.git
   cd TailorResume
   ```
2. Install dependencies:
   ```bash
   npm install
   ```

## Running Locally for Development

To start the application in development mode:
```bash
npm run dev
```

## Building for Production

To create a standalone executable for your operating system:
```bash
npm run dist
```
The packaged executable will be generated inside the `release` folder (e.g., `release/Resume Tailor Setup 1.0.0.exe` on Windows).

## How to Use

1. Open the **Resume Tailor** application.
2. Paste your massive, unstructured **Master Resume** into the left panel.
3. Paste the **Job Requirements** (or the target job description) into the right panel.
4. Click **Run Pipeline**.
5. Wait ~30-60 seconds for the local LLM to analyze, prune, format, and assemble the tailored resume.
6. The perfectly customized resume will appear on your screen, ready to be copied into your editor or exported.

## Architecture

The AI pipeline is powered by `LangGraph` and executes in 5 specific nodes:
1. **Extract Headings:** Identifies section boundaries perfectly.
2. **Parse Requirements:** Parses the job description and builds an Explicit Exclusions blacklist.
3. **Tailor Sections:** Prunes irrelevant bullet points and projects while honoring the exclusions list.
4. **Assemble Output:** Stitches the surviving sections back together.
5. **Format Resume:** Enforces formatting consistency (bullet types, spacing) without mutating content.
6. **Code-Level Watchdogs:** A post-processing script (`sanitizeOutput`) rigorously guarantees that no metrics were dropped, small sections (like Languages) weren't accidentally hallucinated away, and no random LLM metadata (e.g. "Note: I removed X") bled into the final document.

## License
MIT License
