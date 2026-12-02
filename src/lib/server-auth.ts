/**
 * Helpers de autenticación server-side para Route Handlers.
 *
 * ADMIN_EMAILS replica isAdmin() de firestore.rules — mantener ambos sincronizados.
 * Usar en todo endpoint que escriba con Admin SDK sobre un workspaceId recibido del cliente.
 */

import type { NextRequest } from "next/server";
import { getAuth }          from "firebase-admin/auth";
import { getAdminApp }      from "@/lib/firebase-admin";

const ADMIN_EMAILS = ["u.cannmx@gmail.com", "benjacob.urrutia@gmail.com"];

export interface AuthedUser {
  uid:     string;
  email:   string | null;
  isAdmin: boolean;
}

/** Verifica el Firebase ID token del header Authorization. null si falta o es inválido. */
export async function getAuthedUser(req: NextRequest): Promise<AuthedUser | null> {
  const header = req.headers.get("Authorization") ?? "";
  const token  = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;
  try {
    const decoded = await getAuth(getAdminApp()).verifyIdToken(token);
    const email   = decoded.email ?? null;
    return { uid: decoded.uid, email, isAdmin: !!email && ADMIN_EMAILS.includes(email) };
  } catch {
    return null;
  }
}

/** Igual que getAuthedUser pero exige rol administrador. */
export async function requireAdmin(req: NextRequest): Promise<AuthedUser | null> {
  const user = await getAuthedUser(req);
  return user?.isAdmin ? user : null;
}
