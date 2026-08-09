import { type LocalDraft, localDraftSchema } from "@/lib/schemas/generation";

const STORAGE_KEY = "heraldia:draft:v2";

export function loadLocalDraft() {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value ? localDraftSchema.parse(JSON.parse(value)) : undefined;
  } catch {
    return undefined;
  }
}

export function saveLocalDraft(draft: LocalDraft) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearLocalDraft() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
