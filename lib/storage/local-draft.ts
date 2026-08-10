import {
  type GeneratedEmblem,
  type LocalDraft,
  localDraftSchema,
} from "@/lib/schemas/generation";
import { surnameSlug } from "@/lib/schemas/input";

const STORAGE_KEY = "heraldia:draft:v3";
const LEGACY_STORAGE_KEY = "heraldia:draft:v2";
const DATABASE_NAME = "heraldia-drafts";
const DATABASE_VERSION = 1;
const IMAGE_STORE = "images";

export type HydratedLocalDraft = Omit<LocalDraft, "emblems"> & {
  emblems: Record<string, GeneratedEmblem>;
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(IMAGE_STORE)) {
        database.createObjectStore(IMAGE_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function writeImage(key: string, blob: Blob) {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(IMAGE_STORE, "readwrite");
    transaction.objectStore(IMAGE_STORE).put(blob, key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  database.close();
}

async function readImage(key: string): Promise<Blob | undefined> {
  const database = await openDatabase();
  const blob = await new Promise<Blob | undefined>((resolve, reject) => {
    const request = database
      .transaction(IMAGE_STORE, "readonly")
      .objectStore(IMAGE_STORE)
      .get(key);
    request.onsuccess = () =>
      resolve(request.result instanceof Blob ? request.result : undefined);
    request.onerror = () => reject(request.error);
  });
  database.close();
  return blob;
}

async function clearImages() {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(IMAGE_STORE, "readwrite");
    transaction.objectStore(IMAGE_STORE).clear();
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
  database.close();
}

function base64ToBlob(value: string, mimeType: string) {
  const bytes = Uint8Array.from(atob(value), (character) =>
    character.charCodeAt(0),
  );
  return new Blob([bytes], { type: mimeType });
}

async function blobToBase64(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const chunkSize = 32_768;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(offset, offset + chunkSize),
    );
  }
  return btoa(binary);
}

async function loadEmblemImage(id: string | null, imageKey: string | null) {
  if (id) {
    try {
      const response = await fetch(`/api/emblem/${id}`);
      if (response.ok) return await response.blob();
    } catch {
      // The local blob remains the private/offline fallback.
    }
  }
  return imageKey ? readImage(imageKey) : undefined;
}

export async function loadLocalDraft(): Promise<
  HydratedLocalDraft | undefined
> {
  try {
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    const value = window.localStorage.getItem(STORAGE_KEY);
    if (!value) return undefined;
    const draft = localDraftSchema.parse(JSON.parse(value));
    const hydratedEntries = await Promise.all(
      Object.entries(draft.emblems).map(async ([surname, emblem]) => {
        const blob = await loadEmblemImage(emblem.id, emblem.imageKey);
        if (!blob) return undefined;
        return [
          surname,
          {
            surname: emblem.surname,
            locale: emblem.locale,
            imageBase64: await blobToBase64(blob),
            mimeType: emblem.mimeType,
            model: emblem.model,
            visualBrief: emblem.visualBrief,
            id: emblem.id,
          },
        ] as const;
      }),
    );
    return {
      ...draft,
      emblems: Object.fromEntries(
        hydratedEntries.filter(
          (entry): entry is NonNullable<typeof entry> => entry !== undefined,
        ),
      ),
    };
  } catch {
    return undefined;
  }
}

export async function saveLocalDraft(
  draft: Omit<HydratedLocalDraft, "version">,
) {
  try {
    const entries = await Promise.all(
      Object.entries(draft.emblems).map(async ([surname, emblem]) => {
        let imageKey: string | null = `draft:${surnameSlug(surname)}`;
        try {
          await writeImage(
            imageKey,
            base64ToBlob(emblem.imageBase64, emblem.mimeType),
          );
        } catch (error) {
          if (!emblem.id) throw error;
          imageKey = null;
        }
        const { imageBase64: _imageBase64, ...metadata } = emblem;
        return [surname, { ...metadata, imageKey }] as const;
      }),
    );
    const storedDraft: LocalDraft = {
      ...draft,
      version: 3,
      emblems: Object.fromEntries(entries),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(storedDraft));
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export async function clearLocalDraft() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    await clearImages();
    return true;
  } catch {
    return false;
  }
}
