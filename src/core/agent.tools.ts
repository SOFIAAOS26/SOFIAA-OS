/**
 * SOFIAA Sprint G-2 — Agent Tools
 *
 * Los tres tools que el AgentRuntime puede ejecutar en el loop ReAct.
 * Cada tool implementa AgentTool y wrappea infraestructura ya existente
 * en lugar de reinventarla.
 *
 *   query_data    → Capability Runtime (Firestore, Monday, REST, Mock)
 *   search_memory → Memoria a largo plazo + historial de sesión
 *   analyze       → Sub-llamada LLM para análisis profundo de datos
 *
 * Filosofía:
 *   El LLM decide cuándo llamar cada tool.
 *   El tool devuelve SIEMPRE un string legible por el LLM.
 *   Errores → string descriptivo (nunca throw) para que el LLM continúe.
 */

import type { AgentContext, AgentTool } from "./agent.types";

// ── Tipos auxiliares (inline para no crear dependencias circulares) ─────────

interface CapabilityResultPayload {
  resumen?: string;
  metricas?: Record<string, number | string>;
  insights?: string[];
  error?: string;
}

// ── Tool 1: query_data ─────────────────────────────────────────────────────

/**
 * Consulta una capability empresarial via el Capability Gateway.
 * El agente puede solicitar datos de clientes, proyectos, empleados, etc.
 * Los permisos se validan server-side por el gateway.
 */
export const queryDataTool: AgentTool = {
  name: "query_data",
  description:
    "Consulta datos empresariales en tiempo real: clientes, proyectos, proveedores, " +
    "empleados, métricas financieras o KPIs. Úsalo cuando necesites información " +
    "específica que no está en el historial de conversación.",

  parameters: {
    type: "object",
    properties: {
      capability_id: {
        type: "string",
        description:
          "ID de la capability a consultar " +
          "(ej: ConsultarClientes, ResumenROI, ResumenEmpleados, ResumenBriefs, ResumenProveedores)",
      },
      filtros: {
        type: "string",
        description:
          "Filtros opcionales en lenguaje natural " +
          "(ej: 'activos', 'del último mes', 'con monto > 10000')",
      },
    },
    required: ["capability_id"],
  },

  async execute(params, ctx: AgentContext): Promise<string> {
    const capId   = String(params.capability_id ?? "").trim();
    const filtros = params.filtros ? String(params.filtros) : undefined;

    if (!capId) return "Error: se requiere capability_id para consultar datos.";

    try {
      // C-04: en servidor no existe fetch relativo ni /api/capability.
      // Se usa el CapabilityGateway en proceso (misma autorización que el chat).
      const { capabilityGateway } = await import("./capability.gateway");
      const { promptBlock } = await capabilityGateway.execute(capId, {
        userId:      ctx.userId,
        userRole:    ctx.userRole,
        extensionId: ctx.extensionId,
        activePath:  ctx.activePath,
        params:      filtros ? { filtros } : undefined,
      });
      return promptBlock || "La consulta no devolvió datos disponibles.";
    } catch {
      // C-03 (DEC-013): nunca devolver mensajes internos (roles, rutas, ids)
      return "No fue posible obtener esos datos con los permisos actuales.";
    }
  },
};

// ── Tool 2: search_memory ──────────────────────────────────────────────────

/**
 * Busca en la memoria a largo plazo y el historial de conversación actual.
 * Útil cuando el agente necesita contexto de sesiones anteriores
 * o quiere encontrar si el usuario ya explicó algo antes.
 */
export const searchMemoryTool: AgentTool = {
  name: "search_memory",
  description:
    "Busca en la memoria acumulada del usuario: historial de conversaciones previas, " +
    "preferencias guardadas y contexto de sesiones anteriores. " +
    "Úsalo cuando necesites recordar algo que el usuario mencionó antes.",

  parameters: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: "Qué buscar en la memoria (ej: 'presupuesto', 'preferencias de diseño', 'nombre de proyecto')",
      },
      scope: {
        type: "string",
        enum: ["long_term", "session", "both"],
        description:
          "Dónde buscar: long_term (memoria persistente), session (conversación actual), both (ambas)",
      },
    },
    required: ["query"],
  },

  async execute(params, ctx: AgentContext): Promise<string> {
    const query = String(params.query ?? "").trim().toLowerCase();
    const scope = String(params.scope ?? "both");

    if (!query) return "Error: se requiere una query para buscar en memoria.";

    const results: string[] = [];

    // ── Long-term memory ────────────────────────────────────────────────
    // C-03 (DEC-013): antes se filtraban líneas de ctx.systemContent, lo que
    // devolvía fragmentos del mensaje de sistema como observación (y al usuario
    // en el fallback). La memoria larga ya está en el contexto; no se re-expone.
    if (scope === "long_term") {
      results.push("[Memoria larga] Usa el contexto ya disponible de la conversación.");
    }

    // ── Session history ─────────────────────────────────────────────────
    if (scope === "session" || scope === "both") {
      const sessionHits = ctx.messages
        .filter(m => m.role === "user" && m.content.toLowerCase().includes(query))
        .slice(-5); // máximo 5 mensajes relevantes

      if (sessionHits.length > 0) {
        const hitText = sessionHits
          .map(m => `  "${m.content.slice(0, 200)}"`)
          .join("\n");
        results.push(`[Sesión actual — ${sessionHits.length} mensaje(s) relevante(s)]\n${hitText}`);
      } else if (scope === "session") {
        results.push("[Sesión actual] No se encontraron mensajes con ese término.");
      }
    }

    return results.length > 0
      ? results.join("\n\n")
      : `No se encontraron referencias a "${query}" en la memoria disponible.`;
  },
};

// ── Tool 3: analyze ────────────────────────────────────────────────────────

/**
 * Lanza una sub-llamada LLM para análisis profundo sobre datos ya recopilados.
 * Ideal para comparar opciones, extraer conclusiones o redactar síntesis
 * sin mezclar el razonamiento interno con el output al usuario.
 */
export const analyzeTool: AgentTool = {
  name: "analyze",
  description:
    "Realiza un análisis profundo sobre datos o texto proporcionado. " +
    "Úsalo para comparar opciones, detectar patrones, extraer conclusiones " +
    "o redactar una síntesis estructurada antes de responder al usuario.",

  parameters: {
    type: "object",
    properties: {
      data: {
        type: "string",
        description: "Los datos o texto a analizar (máx ~2000 caracteres para ser eficiente)",
      },
      instruction: {
        type: "string",
        description:
          "Qué análisis realizar " +
          "(ej: 'compara y ordena por rentabilidad', 'identifica riesgos', 'resume en 3 puntos clave')",
      },
    },
    required: ["data", "instruction"],
  },

  async execute(params, _ctx: AgentContext): Promise<string> {
    const data        = String(params.data ?? "").trim().slice(0, 2000);
    const instruction = String(params.instruction ?? "").trim();

    if (!data)        return "Error: se requieren datos para analizar.";
    if (!instruction) return "Error: se requiere una instrucción de análisis.";

    // C-04: llamada directa (fetch relativo falla en servidor).
    const { callGroq } = await import("@/lib/groq");
    const analysis = await callGroq(
      `DATOS:\n${data}\n\nINSTRUCCIÓN DE ANÁLISIS:\n${instruction}\n\nResponde en español, máximo 300 palabras, sin preámbulos.`,
      { maxTokens: 512, temperature: 0.3, system: "Eres un analista de datos experto. Responde de forma concisa y directa." },
    );
    return analysis ?? "El análisis no está disponible ahora; continúa con los datos ya recopilados.";
  },
};

// ── Registro de todos los tools del agente ─────────────────────────────────

/**
 * Array de todos los AgentTools disponibles para el AgentRuntime.
 * Importar este array al instanciar AgentRuntime:
 *
 *   const runtime = new AgentRuntime(AGENT_TOOLS);
 */
export const AGENT_TOOLS: AgentTool[] = [
  queryDataTool,
  searchMemoryTool,
  analyzeTool,
];
