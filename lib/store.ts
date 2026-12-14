import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createSeedState } from "./seed";
import type { StoreState } from "./types";

// shortcut: local JSON persistence instead of live Supabase Postgres, swap queries when NEXT_PUBLIC_SUPABASE_URL is configured
const STORE_PATH = path.join(process.cwd(), "data", "store.json");

let memoryFallback: StoreState | null = null;

export async function readStore(): Promise<StoreState> {
  try {
    const raw = await readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as StoreState;
    if (parsed && typeof parsed.version === "number" && Array.isArray(parsed.clients)) {
      memoryFallback = parsed;
      return parsed;
    }
  } catch {
    // Missing or unreadable file initializes cleanly from PRD baseline seed
  }

  if (memoryFallback) {
    return memoryFallback;
  }

  const seeded = createSeedState();
  await writeStore(seeded);
  return seeded;
}

export async function writeStore(state: StoreState): Promise<void> {
  memoryFallback = state;
  try {
    await mkdir(path.dirname(STORE_PATH), { recursive: true });
    await writeFile(STORE_PATH, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Read-only filesystem (e.g. serverless deployment) safely keeps in-memory state
  }
}

export async function resetStore(): Promise<StoreState> {
  const fresh = createSeedState();
  await writeStore(fresh);
  return fresh;
}
