/**
 * Helper compartido de autenticación para rutas API (QA-E2E, dic-2026).
 * Verifica el Firebase ID token enviado como `Authorization: Bearer <token>`.
 */
import type { NextRequest } from "next/server";
import { getAuth } from "firebase-admin/auth";
import { getAdminApp } from "@/lib/firebase-admin";

export async function verifyRequestUser(req: NextRequest | Request): Promise<string | null> {
  const header = req.headers.get("Authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;
  try {
    const decoded = await getAuth(getAdminApp()).verifyIdToken(token);
    return decoded.uid;
  } catch {
    return null;
  }
}
