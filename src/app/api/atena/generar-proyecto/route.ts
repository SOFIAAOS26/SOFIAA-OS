/**
 * POST /api/atena/generar-proyecto
 *
 * Genera un plan de proyecto completo usando Groq (openai/gpt-oss-120b).
 * Metodologías: PMBOK, Lean Six Sigma DMAIC/DMADV, Poka-Yoke, Kaizen.
 *
 * Body: { nombre, area, metodologia, problema, objetivo, duracionMeses, presupuesto }
 * Response: { generated: ProyectoGenerado }
 *
 * Requiere Authorization: Bearer <firebase-id-token> (consume cuota de Groq).
 */

import { NextRequest, NextResponse } from "next/server";
import { getAuth }                   from "firebase-admin/auth";
import { getAdminApp }               from "@/lib/firebase-admin";
import { callGroq }                  from "@/lib/groq";

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") ?? "";
  const token      = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
  if (!token) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    await getAuth(getAdminApp()).verifyIdToken(token);
  } catch {
    return NextResponse.json({ error: "Token inválido" }, { status: 401 });
  }

  let body: {
    nombre?:        unknown;
    area?:          unknown;
    metodologia?:   unknown;
    problema?:      unknown;
    objetivo?:      unknown;
    duracionMeses?: unknown;
    presupuesto?:   unknown;
  };
  try {
    body = (await req.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const nombre      = str(body.nombre, 200);
  const problema    = str(body.problema, 4000);
  const area        = str(body.area, 100) || undefined;
  const objetivo    = str(body.objetivo, 4000) || undefined;
  const metodologia = body.metodologia === "DMADV" ? "DMADV" : "DMAIC";
  const presupuesto = Math.max(0, Number(body.presupuesto) || 0);

  if (!nombre || !problema) {
    return NextResponse.json(
      { error: "nombre y problema son campos requeridos" },
      { status: 400 },
    );
  }

  const metodo     = metodologia;
  const meses      = Math.min(36, Math.max(1, Math.round(Number(body.duracionMeses) || 6)));
  const semanas    = meses * 4;
  const fases      = metodo === "DMADV"
    ? "DEFINE, MEASURE, ANALYZE, DESIGN, VERIFY"
    : "DEFINE, MEASURE, ANALYZE, IMPROVE, CONTROL";

  const prompt = `Eres ATENA, motor de inteligencia científica especializado en:
- PMBOK 7a edición: acta de constitución, WBS, gestión de riesgos, stakeholders
- Lean Six Sigma ${metodo}: CTQ, VOC, MSA, FMEA, SPC, Sigma Level, DPMO
- Poka-Yoke: dispositivos anti-error, sensores de presencia, controles visuales, sistemas baka-yoke
- Kaizen: eventos Gemba, 5S, SMED, Kanban, círculos de calidad, mejora rápida
- Teoría de Restricciones (TOC): cuello de botella, buffer, drum-buffer-rope

Genera un plan de proyecto completo en JSON para:

NOMBRE: ${nombre}
ÁREA/PROCESO: ${area ?? "General"}
METODOLOGÍA: ${metodo} (fases: ${fases})
PROBLEMA DETECTADO: ${problema}
OBJETIVO DESEADO: ${objetivo ?? "Mejorar los indicadores del proceso"}
DURACIÓN: ${meses} meses (${semanas} semanas)
PRESUPUESTO ESTIMADO: $${presupuesto ?? 0} MXN

Devuelve SOLO JSON válido con esta estructura exacta:
{
  "charter": {
    "objetivoSMART": "Objetivo específico medible alcanzable relevante temporal — 2-3 oraciones con métricas concretas y fecha límite",
    "alcance": "Descripción del alcance: qué procesos incluye, qué líneas/áreas/productos cubre",
    "limites": "Límites: qué queda fuera del proyecto, restricciones de presupuesto/tiempo/recursos",
    "ctq": [
      { "nombre": "Variable CTQ", "unidad": "unidad de medida", "valorActual": 0, "valorObjetivo": 0, "lsl": 0, "usl": 0 }
    ]
  },
  "hitos": [
    { "fase": "DEFINE", "nombre": "Nombre del hito", "descripcion": "Qué se hace y por qué", "entregable": "Documento/resultado concreto", "semana": 1, "tipo": "PUERTA" }
  ],
  "riesgos": [
    { "descripcion": "Descripción del riesgo específico", "probabilidad": "ALTA", "impacto": "ALTO", "tipo": "TECNICO", "mitigacion": "Acción concreta de mitigación", "pokayoke": "Mecanismo poka-yoke específico: sensor/visual/físico que previene el error" }
  ],
  "amefInicial": [
    { "pasoDelProceso": "Paso del proceso", "modoDeFalla": "Cómo falla exactamente", "efectoDelFallo": "Impacto en cliente/proceso", "causaRaiz": "Causa raíz (5 Porqués)", "controlesActuales": "Controles existentes hoy", "severidad": 7, "ocurrencia": 5, "deteccion": 6, "accionCorrectiva": "Acción correctiva recomendada con responsable" }
  ],
  "kaizenEvents": [
    { "nombre": "Nombre del Kaizen", "fase": "IMPROVE", "descripcion": "Objetivo y metodología del evento", "duracionDias": 5, "metricaObjetivo": "Métrica con valor objetivo numérico" }
  ]
}

Cantidades requeridas:
- CTQ: 3-5 variables críticas para la calidad con valores numéricos realistas
- Hitos: 10-15 hitos distribuidos en ${semanas} semanas (2-3 por fase ${metodo})
- Riesgos: 5-8 riesgos con poka-yokes MUY específicos al proceso (no genéricos)
- AMEF: 4-6 ítems; severidad/ocurrencia/detección entre 1-10, realistas para el sector
- Kaizen: 2-3 eventos en fase IMPROVE con métricas concretas

Usa terminología LSS técnica y real. Todos los números deben ser realistas para el área/proceso descrito.`;

  const raw = await callGroq(prompt, {
    maxTokens:   3500,
    temperature: 0.65,
    json:        true,
  });

  if (!raw) {
    return NextResponse.json(
      { error: "Error al conectar con el motor de IA. Intenta de nuevo en unos segundos." },
      { status: 500 },
    );
  }

  try {
    const generated = JSON.parse(raw);
    return NextResponse.json({ generated });
  } catch {
    return NextResponse.json(
      { error: "La IA devolvió una respuesta no estructurada. Intenta de nuevo." },
      { status: 500 },
    );
  }
}
