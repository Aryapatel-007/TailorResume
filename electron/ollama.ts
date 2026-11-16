/**
 * Minimal client for a local Ollama server (OpenAI-compatible endpoint).
 */

export interface OllamaConfig {
  /** Base URL of the Ollama server, e.g. http://localhost:11434 */
  baseUrl: string;
  /** Model tag, e.g. llama3.1 */
  model: string;
}

export const DEFAULT_OLLAMA_CONFIG: OllamaConfig = {
  baseUrl: process.env.OLLAMA_HOST || 'http://localhost:11434',
  model: process.env.RESUME_TAILOR_MODEL || 'llama3.1',
};

function trimSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

export class OllamaError extends Error {}

async function complete(
  config: OllamaConfig,
  systemPrompt: string,
  userMessage: string,
  temperature: number,
  json: boolean,
): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`${trimSlash(config.baseUrl)}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ollama' },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        temperature,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      }),
    });
  } catch {
    throw new OllamaError(`Cannot reach Ollama at ${config.baseUrl}. Start it with "ollama serve".`);
  }

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    if (response.status === 404 || /not found/i.test(body)) {
      throw new OllamaError(`Model "${config.model}" is not installed. Run "ollama pull ${config.model}".`);
    }
    throw new OllamaError(`Ollama request failed (${response.status}). ${body.slice(0, 200)}`);
  }

  const data = await response.json();
  return String(data?.choices?.[0]?.message?.content ?? '');
}

export function completeJson(config: OllamaConfig, system: string, user: string, temperature = 0.1): Promise<string> {
  return complete(config, system, user, temperature, true);
}

export function completeText(config: OllamaConfig, system: string, user: string, temperature = 0.2): Promise<string> {
  return complete(config, system, user, temperature, false);
}

export interface OllamaStatus {
  running: boolean;
  modelInstalled: boolean;
  models: string[];
}

/** Checks whether the server is up and the configured model is pulled. */
export async function checkOllama(config: OllamaConfig): Promise<OllamaStatus> {
  try {
    const res = await fetch(`${trimSlash(config.baseUrl)}/api/tags`);
    if (!res.ok) return { running: false, modelInstalled: false, models: [] };
    const data = await res.json();
    const models: string[] = (data?.models ?? []).map((m: { name: string }) => m.name);
    const wanted = config.model.includes(':') ? config.model : `${config.model}:latest`;
    const modelInstalled = models.some((m) => m === config.model || m === wanted);
    return { running: true, modelInstalled, models };
  } catch {
    return { running: false, modelInstalled: false, models: [] };
  }
}
