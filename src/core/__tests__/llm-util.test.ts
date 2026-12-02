import { describe, it, expect } from "vitest";
import { extractJson } from "@/lib/llm-util";

describe("extractJson", () => {
  it("JSON limpio", () => expect(extractJson('{"a":1}')).toBe('{"a":1}'));
  it("con bloque ```json", () => expect(JSON.parse(extractJson('```json\n{"a":[1,2]}\n```')!)).toEqual({ a: [1, 2] }));
  it("con texto alrededor", () => expect(JSON.parse(extractJson('Claro, aquí está: {"x":"}"} gracias')!)).toEqual({ x: "}" }));
  it("array", () => expect(JSON.parse(extractJson('resultado: [ {"k":1} ]')!)).toEqual([{ k: 1 }]));
  it("sin JSON → null", () => expect(extractJson("no hay nada aquí")).toBeNull());
  it("JSON truncado → null", () => expect(extractJson('{"a": "sin cerrar')).toBeNull());
});
