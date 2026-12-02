/**
 * DEPRECADO (QA-E2E · dic-2026, DEC-015): SOFIAA ya no depende de Groq.
 *
 * `callGroq` se conserva solo como alias para no tocar los módulos que lo importan.
 * Ahora enruta: laboratorio local → respaldo Gemini (ver src/lib/llm-util.ts).
 * Para código nuevo usa `callLLM` de "@/lib/llm-util".
 */
import { callLLM, type LLMUtilOpts } from "@/lib/llm-util";

export async function callGroq(prompt: string, opts: LLMUtilOpts = {}): Promise<string | null> {
  return callLLM(prompt, opts);
}
