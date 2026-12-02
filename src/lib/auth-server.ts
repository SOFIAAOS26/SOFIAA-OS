/**
 * QA C-01 — Sesión verificada en el servidor para rutas API.
 *
 * El uid y el rol se derivan SIEMPRE del ID token de Firebase (header
 * Authorization: Bearer <idToken>) y del documento usuarios/{uid}.
 * Nunca se confía en userId / userRole enviados en el body.
 */
import { getAuth } from "firebase-admin/auth";
import type { NextRequest } from "next/server";
import { getAdminApp, getAdminDb } from "@/lib/firebase-admin";

export interface ServerSession {
  uid:  string;
  role: string;
}

export async function getServerSession(req: NextRequest): Promise<ServerSession | null> {
  const header = req.headers.get("authorization") ?? "";
  const token  = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;

  try {
    const decoded = await getAuth(getAdminApp()).verifyIdToken(token);
    let role = "user";
    try {
      const snap = await getAdminDb().collection("usuarios").doc(decoded.uid).get();
      const rol  = snap.exists ? (snap.data()?.rol as string | undefined) : undefined;
      if (rol) role = rol;
    } catch {
      // Sin perfil legible → rol mínimo
    }
    return { uid: decoded.uid, role };
  } catch {
    return null;
  }
}
