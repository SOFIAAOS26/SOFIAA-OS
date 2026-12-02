/**
 * Utilidad LLM de una sola llamada para módulos de extensiones (QA-E2E · dic-2026).
 *
 * Política (DEC-015 / DEC-013):
 *   1. Laboratorio local (gateway por túnel) — primario.
 *   2. Gemini — respaldo si el lab no responde.
 *   3. Groq NO se usa.
 * Nunca lanza: devuelve null si ningún motor responde; el caller decide su fallback.
 * Nunca registra textos ni claves (solo motivo y ms).
 */
import { chatConRespaldo, type Msg } from "@/lib/labClient";

export interface LLMUtilOpts {
  maxTokens?: number;
  temperature?: number;
  /** El caller espera JSON: se pide explícitamente y se extrae el primer objeto JSON válido. */
  json?: boolean;
  system?: string;
  /** Esfuerzo de razonamiento en el lab (low por defecto para tareas utilitarias). */
  effort?: "low" | "medium" | "high";
  timeoutMs?: number;
}

const GEMINI_MODEL = "gemini-3.6-flash";

/** Extrae el primer objeto/array JSON de un texto (quita bloques ``` y texto alrededor). */
export function extractJson(text: string): string | null {
  const clean = text.replace(/```(?:json)?/gi, "").trim();
  try { JSON.parse(clean); return clean; } catch { /* sigue */ }
  const starts = [clean.indexOf("{"), clean.indexOf("[")].filter((i) => i >= 0);
  if (!starts.length) return null;
  const start = Math.min(...starts);
  const open = clean[start];
  const close = open === "{" ? "}" : "]";
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < clean.length; i++) {
    const c = clean[i];
    if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
    if (c === '"') inStr = true;
    else if (c === open) depth++;
    else if (c === close && --depth === 0) {
      const candidate = clean.slice(start, i + 1);
      try { JSON.parse(candidate); return candidate; } catch { return null; }
    }
  }
  return null;
}

async function callGemini(messages: Msg[], opts: LLMUtilOpts): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("gemini_no_configurado");
  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        contents,
        generationConfig: {
          maxOutputTokens: opts.maxTokens ?? 800,
          temperature: opts.temperature ?? 0.4,
          ...(opts.json ? { responseMimeType: "application/json" } : {}),
        },
      }),
    },
  );
  if (!res.ok) throw new Error(`gemini_http_${res.status}`);
  const j = await res.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  if (!text) throw new Error("gemini_vacio");
  return text;
}

export async function callLLM(prompt: string, opts: LLMUtilOpts = {}): Promise<string | null> {
  const jsonHint = opts.json
    ? "\n\nResponde únicamente con un objeto JSON válido, sin texto adicional ni bloques de código."
    : "";
  const messages: Msg[] = [
    ...(opts.system ? [{ role: "system" as const, content: opts.system }] : []),
    { role: "user" as const, content: prompt + jsonHint },
  ];
  // Los modelos de razonamiento consumen tokens antes de la respuesta final: piso de 1024.
  const maxTokens = Math.max(opts.maxTokens ?? 800, 1024);

  const viaGemini = (msgs: Msg[]) => callGemini(msgs, { ...opts, maxTokens });

  let texto: string | null = null;
  try {
    if (process.env.LAB_URL) {
      const r = await chatConRespaldo(
        messages,
        { maxTokens, timeoutMs: opts.timeoutMs ?? 20000, extra: { reasoning_effort: opts.effort ?? "low" } },
        viaGemini,
      );
      if (r.fuente === "respaldo") console.warn(`[llm-util] respaldo Gemini · motivo=${r.motivo} · ${r.ms}ms`);
      texto = r.texto;
    } else {
      texto = await viaGemini(messages);
    }
  } catch (e) {
    console.error(`[llm-util] sin motor disponible: ${(e as Error)?.message ?? "error"}`);
    return null;
  }

  if (!texto) return null;
  if (!opts.json) return texto;
  const json = extractJson(texto);
  if (json) return json;
  // El lab respondió pero sin JSON válido → un intento con Gemini en modo JSON.
  try {
    const t2 = await viaGemini(messages);
    return extractJson(t2);
  } catch {
    return null;
  }
}
