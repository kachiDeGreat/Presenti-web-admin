import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "../config/firebase";
import type { AskPresentiMessage } from "./geminiService";

const MAX_HISTORY_MESSAGES = 30;

function getLocalStorageKey(orgId: string, userId: string): string {
  return `presenti_ai_chat_${orgId}_${userId}`;
}

export function getCachedAIChatHistory(orgId?: string, userId?: string): AskPresentiMessage[] {
  if (!orgId) return [];
  try {
    const raw = localStorage.getItem(getLocalStorageKey(orgId, userId || "default"));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function subscribeToAIChatHistory(
  orgId: string | undefined,
  userId: string | undefined,
  onUpdate: (messages: AskPresentiMessage[]) => void
): () => void {
  if (!orgId || !db) return () => {};
  const uid = userId || "default";
  const localKey = getLocalStorageKey(orgId, uid);

  // Instant local seed
  const cached = getCachedAIChatHistory(orgId, uid);
  if (cached.length > 0) {
    onUpdate(cached);
  }

  const chatRef = doc(db, "churches", orgId, "ai_chats", uid);
  return onSnapshot(
    chatRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        const msgs = Array.isArray(data?.messages) ? (data.messages as AskPresentiMessage[]) : [];
        try {
          localStorage.setItem(localKey, JSON.stringify(msgs));
        } catch {
          // ignore storage quota errors
        }
        onUpdate(msgs);
      }
    },
    (err) => {
      console.warn("AI chat history sync notice:", err);
    }
  );
}

export async function saveAIChatHistory(
  orgId: string | undefined,
  userId: string | undefined,
  messages: AskPresentiMessage[]
): Promise<void> {
  if (!orgId) return;
  const uid = userId || "default";
  const trimmed = messages.slice(-MAX_HISTORY_MESSAGES);

  try {
    localStorage.setItem(getLocalStorageKey(orgId, uid), JSON.stringify(trimmed));
  } catch {
    // ignore
  }

  if (!db) return;
  try {
    const chatRef = doc(db, "churches", orgId, "ai_chats", uid);
    await setDoc(
      chatRef,
      {
        messages: trimmed,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn("Failed to sync AI chat history to cloud:", err);
  }
}

export async function clearAIChatHistory(
  orgId: string | undefined,
  userId: string | undefined
): Promise<void> {
  if (!orgId) return;
  const uid = userId || "default";

  try {
    localStorage.removeItem(getLocalStorageKey(orgId, uid));
  } catch {
    // ignore
  }

  if (!db) return;
  try {
    const chatRef = doc(db, "churches", orgId, "ai_chats", uid);
    await setDoc(
      chatRef,
      {
        messages: [],
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn("Failed to clear cloud AI chat history:", err);
  }
}
