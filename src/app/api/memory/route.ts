import { NextRequest, NextResponse } from "next/server";
import { callLLM } from "@/lib/llm-util";

type Message = { role: "user" | "assistant"; content: string };

// QA-E2E: antes llamaba directo a Groq (DEC-015) y aceptaba entradas sin límite
// (endpoint público → proxy abierto). Ahora: lab → Gemini, con topes de tamaño.
const MAX_MSGS = 40;
const MAX_CHARS = 16000;

const SYSTEM = `Eres un extractor de memoria. Analiza la conversación y extrae en 3 oraciones máximo los hechos más importantes sobre el usuario: su nombre, sus proyectos, sus intereses, sus necesidades o cualquier dato personal que haya compartido. Solo incluye información que el usuario mencionó explícitamente. Sé muy conciso. Si no hay información relevante sobre el usuario, responde exactamente: "sin datos".`;

export async function POST(req: NextRequest) {
  let messages: Message[] | undefined;
  try {
    ({ messages } = (await req.json()) as { messages?: Message[] });
  } catch {
    return NextResponse.json({ memory: null }, { status: 400 });
  }
  if (!Array.isArray(messages) || messages.length < 2) {
    return NextResponse.json({ memory: null });
  }

  const conversation = messages
    .slice(-MAX_MSGS)
    .filter((m) => m && typeof m.content === "string")
    .map((m) => `${m.role === "user" ? "Usuario" : "SOFIAA"}: ${m.content}`)
    .join("\n")
    .slice(-MAX_CHARS);

  const memory = await callLLM(conversation, { system: SYSTEM, temperature: 0.3, maxTokens: 200 });

  if (!memory || memory.trim().toLowerCase().replace(/[".]/g, "") === "sin datos") {
    return NextResponse.json({ memory: null });
  }
  return NextResponse.json({ memory: memory.trim() });
}
