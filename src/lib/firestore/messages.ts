import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  type DocumentSnapshot,
  type Firestore,
  type FirestoreError,
} from "firebase/firestore";

import { getFirebase } from "@/lib/firebase";

/*
 * Chat del proyecto (`projects/{id}/messages`): todos los miembros leen y
 * escriben, en tiempo real. Cada uno edita o borra lo suyo; el propietario
 * puede borrar cualquier mensaje.
 */

export const MAX_MESSAGE = 4_000;
/** Mensajes que se cargan de golpe; "Cargar anteriores" suma otros tantos. */
export const MESSAGES_PAGE = 100;

export type ChatMessage = {
  id: string;
  authorId: string;
  body: string;
  /** ISO. Mientras se envía, la hora estimada del dispositivo. */
  createdAt: string;
  editedAt: string | null;
  /** Aún no ha llegado al servidor. */
  pending: boolean;
};

export const messagesCollection = (db: Firestore, projectId: string) =>
  collection(db, "projects", projectId, "messages");

function iso(value: unknown) {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

function toMessage(snap: DocumentSnapshot): ChatMessage {
  const d = snap.data({ serverTimestamps: "estimate" }) ?? {};
  return {
    id: snap.id,
    authorId: typeof d.authorId === "string" ? d.authorId : "",
    body: typeof d.body === "string" ? d.body : "",
    createdAt: iso(d.createdAt) ?? new Date().toISOString(),
    editedAt: iso(d.editedAt),
    pending: snap.metadata.hasPendingWrites,
  };
}

/** Los últimos `count` mensajes, del más antiguo al más nuevo. */
export function subscribeMessages(
  projectId: string,
  count: number,
  onChange: (messages: ChatMessage[], hasMore: boolean) => void,
  onError?: (error: FirestoreError) => void,
) {
  const { db } = getFirebase();
  return onSnapshot(
    query(messagesCollection(db, projectId), orderBy("createdAt", "desc"), limit(count)),
    { includeMetadataChanges: true },
    (snapshot) => onChange(snapshot.docs.map(toMessage).reverse(), snapshot.size >= count),
    onError,
  );
}

/** Solo el último mensaje: para el aviso de "mensajes nuevos" de la barra lateral. */
export function subscribeLatestMessage(
  projectId: string,
  onChange: (latest: { authorId: string; createdAt: string } | null) => void,
) {
  const { db } = getFirebase();
  return onSnapshot(
    query(messagesCollection(db, projectId), orderBy("createdAt", "desc"), limit(1)),
    (snapshot) => {
      const first = snapshot.docs[0];
      onChange(first ? { authorId: toMessage(first).authorId, createdAt: toMessage(first).createdAt } : null);
    },
    () => onChange(null),
  );
}

export function sendMessage(projectId: string, uid: string, body: string) {
  const text = body.trim().slice(0, MAX_MESSAGE);
  if (!text) return Promise.reject(new Error("El mensaje está vacío"));
  const { db } = getFirebase();
  return addDoc(messagesCollection(db, projectId), {
    authorId: uid,
    body: text,
    createdAt: serverTimestamp(),
    editedAt: null,
  });
}

export function editMessage(projectId: string, messageId: string, body: string) {
  const text = body.trim().slice(0, MAX_MESSAGE);
  if (!text) return Promise.reject(new Error("El mensaje está vacío"));
  const { db } = getFirebase();
  return updateDoc(doc(messagesCollection(db, projectId), messageId), { body: text, editedAt: serverTimestamp() });
}

export function deleteMessage(projectId: string, messageId: string) {
  const { db } = getFirebase();
  return deleteDoc(doc(messagesCollection(db, projectId), messageId));
}
