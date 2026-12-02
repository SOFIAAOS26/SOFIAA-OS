/**
 * SOFIAA Sprint E — FirestoreProvider
 *
 * Implementación del DataProvider para Firestore.
 * Usa get() puntual — sin onSnapshot, sin listeners permanentes.
 *
 * Cada llamada es atómica: consulta → devuelve → limpia.
 * Máximo 50 documentos por consulta para proteger tokens del prompt.
 */

import type { DataProvider } from "@/core/providers/data.provider";

const MAX_RECORDS = 50;

export class FirestoreProvider implements DataProvider {
  readonly type = "firestore" as const;

  async get(
    config:  Record<string, unknown>,
    params?: Record<string, unknown>
  ): Promise<unknown[]> {
    // C-15: el SDK cliente en el servidor corre sin request.auth → firestore.rules
    // niega todas las lecturas y cada capability terminaba en "No pude obtener los datos".
    // Se usa Admin SDK. REQUIERE C-01 (rol verificado) y C-14 (allowlist) aplicados antes.
    const { getAdminDb } = await import("@/lib/firebase-admin");

    const col = config.collection as string;
    if (!col) throw new Error("[FirestoreProvider] config.collection es requerido");

    let q: import("firebase-admin/firestore").Query = getAdminDb().collection(col);
    if (params?.campo && params?.valor !== undefined) {
      q = q.where(String(params.campo), "==", params.valor);
    }
    if (params?.ordenarPor) {
      q = q.orderBy(String(params.ordenarPor), (params.orden as string) === "desc" ? "desc" : "asc");
    }
    const snap = await q.limit(MAX_RECORDS).get();

    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }
}

export const firestoreProvider = new FirestoreProvider();
