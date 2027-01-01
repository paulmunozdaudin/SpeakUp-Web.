"use client";

/**
 * The voice of the challenges, kept on this device so that people can
 * listen to themselves ("Your audio"): the last 20 takes and, besides, the
 * first one of each challenge. It never goes to our servers.
 *
 * Everything here is best effort. Without room, without IndexedDB or with
 * the audio already cleared by the system, there is simply nothing to play:
 * nothing throws and nobody waits for it.
 */

import type { ChallengeType } from "@/types";
import { PCM_RATE } from "@/lib/pcm-capture";

const DB_NAME = "eloq-audio";
const STORE = "takes";
/** Sorted by owner and date, with the type: what to keep is decided
 *  without reading the audio itself. */
const BY_OWNER = "byOwner";
const KEEP_LAST = 20;
/** Longer ones aren't kept: Android copies up to 25 MB per app. */
export const KEEP_VOICE_UP_TO = 10 * 60;
const WAV_HEADER = 44;
/** Long past what any phone needs for a take: it is not coming. */
const GIVE_UP_MS = 120_000;

interface StoredTake {
  /** The practice's id. */
  id: string;
  owner: string;
  type: ChallengeType;
  createdAt: string;
  seconds: number;
  /** Bytes and not a Blob: older iPhones lose Blobs kept in IndexedDB. */
  mp3: ArrayBuffer;
}

export interface TakeAudio {
  mp3: Blob;
  seconds: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: "id" }).createIndex(BY_OWNER, ["owner", "createdAt", "type"]);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Runs `work` in one transaction: all of it is done, or none. */
async function withTakes<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => T): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const result = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

const ofOwner = (owner: string) => IDBKeyRange.bound([owner], [owner, []]);

/** Newest first: the last ones and the first of each challenge stay. */
function dropOld(store: IDBObjectStore, owner: string) {
  const takes: { id: IDBValidKey; type: string }[] = [];
  const request = store.index(BY_OWNER).openKeyCursor(ofOwner(owner), "prev");
  request.onsuccess = () => {
    const cursor = request.result;
    if (cursor) {
      takes.push({ id: cursor.primaryKey, type: (cursor.key as string[])[2] });
      cursor.continue();
      return;
    }
    const firsts = new Map(takes.map((take) => [take.type, take.id]));
    takes.slice(KEEP_LAST).forEach(({ id, type }) => {
      if (firsts.get(type) !== id) store.delete(id);
    });
  };
}

function compress(pcm: ArrayBuffer): Promise<ArrayBuffer | null> {
  return new Promise((resolve) => {
    const worker = new Worker("/mp3-worker.js");
    const end = (mp3: ArrayBuffer | null) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(mp3);
    };
    const timer = setTimeout(() => end(null), GIVE_UP_MS);
    worker.onmessage = (event: MessageEvent<ArrayBuffer | null>) => end(event.data);
    worker.onerror = () => end(null);
    worker.postMessage({ pcm, rate: PCM_RATE }, [pcm]);
  });
}

/** Being saved right now: opening the result doesn't miss its own audio. */
const saving = new Map<string, Promise<void>>();

/** Keeps the voice of a practice. Returns at once; the work goes on behind. */
export function keepTake(
  practice: { id: string; userId: string; createdAt: string },
  type: ChallengeType,
  wav: Blob,
): void {
  const work = (async () => {
    const pcm = await wav.slice(WAV_HEADER).arrayBuffer();
    const seconds = pcm.byteLength / 2 / PCM_RATE;
    const mp3 = await compress(pcm);
    if (!mp3) return;
    const take: StoredTake = { id: practice.id, owner: practice.userId, type, createdAt: practice.createdAt, seconds, mp3 };
    await withTakes("readwrite", (store) => {
      store.put(take);
      dropOld(store, take.owner);
    });
  })()
    .catch(() => {})
    .finally(() => saving.delete(practice.id));
  saving.set(practice.id, work);
}

/** The voice of a practice, only for the account that recorded it. */
export async function getTake(id: string, owner: string): Promise<TakeAudio | null> {
  try {
    await saving.get(id);
    const request = await withTakes("readonly", (store) => store.get(id) as IDBRequest<StoredTake | undefined>);
    const take = request.result;
    return take?.owner === owner ? { mp3: new Blob([take.mp3], { type: "audio/mpeg" }), seconds: take.seconds } : null;
  } catch {
    return null;
  }
}

export async function deleteTake(id: string): Promise<void> {
  try {
    await saving.get(id);
    await withTakes("readwrite", (store) => void store.delete(id));
  } catch {
    // Nothing kept.
  }
}

/** Every one of an account, when it is deleted. */
export async function deleteTakesOf(owner: string): Promise<void> {
  try {
    await Promise.all(saving.values());
    await withTakes("readwrite", (store) => {
      const request = store.index(BY_OWNER).openKeyCursor(ofOwner(owner));
      request.onsuccess = () => {
        if (!request.result) return;
        store.delete(request.result.primaryKey);
        request.result.continue();
      };
    });
  } catch {
    // Nothing kept.
  }
}

/** Practices that move into another owner's list (the ones from before
 *  signing in) take their audio with them. */
export async function moveTakes(ids: string[], owner: string): Promise<void> {
  try {
    await Promise.all(saving.values());
    await withTakes("readwrite", (store) => {
      ids.forEach((id, i) => {
        const request = store.get(id) as IDBRequest<StoredTake | undefined>;
        request.onsuccess = () => {
          if (request.result) store.put({ ...request.result, owner });
          if (i === ids.length - 1) dropOld(store, owner);
        };
      });
    });
  } catch {
    // They stay unheard, with the old owner.
  }
}
