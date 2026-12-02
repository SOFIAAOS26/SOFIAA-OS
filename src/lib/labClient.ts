// SOFIAA · cliente del laboratorio local con respaldo (H12-4) · SAL-HT12-CLIENT-TS · v1.1 · 01-dic-2026
// Mismo patrón que client_ref.py (probado 8/8 en h12_disconnect). Sin dependencias: usa fetch nativo (Node 18+ / Vercel).
//
// Variables de entorno en Vercel (márcalas como Sensitive; nunca en el código ni en el repositorio):
//   LAB_URL                  → https://<subdominio del laboratorio>   (sin /v1 al final)
//   CF_ACCESS_CLIENT_ID      → Client ID del service token (termina en .access)
//   CF_ACCESS_CLIENT_SECRET  → Client Secret del service token
//   LAB_API_KEY              → clave del gateway (rol app)
//   LAB_TIMEOUT_MS           → opcional; por defecto 40000 (chat). Módulos usan 20000. maxDuration de la ruta ≥ 60 s.
//
// Uso:
//   const r = await chatConRespaldo(messages, { maxTokens: 1024 }, (msgs) => motorDeRespaldo(msgs));
//   r.fuente === "lab" | "respaldo"; r.motivo explica por qué cayó al respaldo (para métricas, sin textos).

export type Msg = { role: "system" | "user" | "assistant"; content: string };
export type Resultado = { fuente: "lab" | "respaldo"; texto: string; estado: number | null; motivo: string | null; ms: number };

const MOTIVOS: Record<number, string> = {
  401: "credenciales", 403: "politica_access", 429: "limite_tasa", 502: "laboratorio_caido",
  503: "saturado_o_cargando", 504: "tope_de_generacion", 524: "borde_timeout", 530: "tunel_caido",
};

export async function chatConRespaldo(
  messages: Msg[],
  opts: { maxTokens?: number; timeoutMs?: number; extra?: Record<string, unknown> } = {},
  respaldo: (messages: Msg[]) => Promise<string>,
): Promise<Resultado> {
  const t0 = Date.now();
  const timeoutMs = opts.timeoutMs ?? Number(process.env.LAB_TIMEOUT_MS ?? 40000);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs); // nunca esperar sin límite
  let estado: number | null = null;
  let motivo: string | null = null;
  try {
    const res = await fetch(`${process.env.LAB_URL}/v1/chat/completions`, {
      method: "POST",
      signal: ctrl.signal,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        // Obligatorio: el User-Agent por defecto de Node/Python puede ser bloqueado (403) por las reglas anti-bots de Cloudflare.
        "User-Agent": "sofiaa-client/1.0",
        "CF-Access-Client-Id":     process.env.CF_ACCESS_CLIENT_ID!,
        "CF-Access-Client-Secret": process.env.CF_ACCESS_CLIENT_SECRET!,
        // X-Api-Key es el header preferente del gateway; Authorization: Bearer como respaldo (contrato SAL-INT-001).
        "X-Api-Key":   process.env.LAB_API_KEY!,
        Authorization: `Bearer ${process.env.LAB_API_KEY}`,
      },
      body: JSON.stringify({ model: "sofiaa-local", messages, max_tokens: opts.maxTokens ?? 1024, ...(opts.extra ?? {}) }),
    });
    estado = res.status;
    if (res.ok) {
      const j = await res.json();
      const texto: string | undefined = j?.choices?.[0]?.message?.content;
      if (typeof texto === "string") {
        return { fuente: "lab", texto, estado, motivo: null, ms: Date.now() - t0 };
      }
      motivo = "respuesta_malformada";
    } else {
      motivo = MOTIVOS[res.status] ?? `http_${res.status}`;
      if (res.status === 401 || res.status === 403) {
        console.error(`[lab] ${motivo}: revisar credenciales/política (no se arregla reintentando)`); // sin textos ni claves
      }
    }
  } catch (e: any) {
    motivo = e?.name === "AbortError" ? "timeout_cliente" : "red";
  } finally {
    clearTimeout(timer);
  }
  const texto = await respaldo(messages);
  return { fuente: "respaldo", texto, estado, motivo, ms: Date.now() - t0 };
}
