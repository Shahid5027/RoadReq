import fs from "node:fs";
import path from "node:path";
import { hashPassword } from "@/lib/auth";
import { advanceDispatchPriority } from "@/lib/dispatch/engine";
import {
  checkSupabaseStatus,
  isSupabaseConfigured,
  loadSnapshotFromSupabase,
  saveSnapshotToSupabase,
  SupabaseStatus,
} from "@/lib/supabase";
import { PlatformDatabase } from "@/types/platform";

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "roadresq-store.json");

type Subscriber = (event: {
  type: string;
  updatedAt: string;
  incidentId?: string;
}) => void;

const globalState = globalThis as typeof globalThis & {
  __rrDb?: PlatformDatabase;
  __rrSubscribers?: Set<Subscriber>;
  __rrSupabaseStatus?: SupabaseStatus;
  __rrLocks?: Map<string, Promise<unknown>>;
  __rrTicker?: ReturnType<typeof setInterval>;
};

export function createEmptyDatabase(): PlatformDatabase {
  const configuredWindow = Number(process.env.DISPATCH_PRIORITY_WINDOW_MS);
  const priorityWindowMs =
    Number.isFinite(configuredWindow) &&
    configuredWindow >= 1000 &&
    configuredWindow <= 60000
      ? configuredWindow
      : 30000;

  return {
    version: 1,
    lastUpdatedAt: new Date().toISOString(),
    config: { priorityWindowMs },
    users: [],
    customerProfiles: [],
    providerProfiles: [],
    chargingStations: [],
    incidents: [],
    notifications: [],
    activityLogs: [],
  };
}

function bootstrapEnvAdmin(db: PlatformDatabase): boolean {
  const adminEmail = process.env.ROADRESQ_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPass = process.env.ROADRESQ_ADMIN_PASSWORD?.trim();
  if (!adminEmail || !adminPass) return false;

  if (db.users.some((u) => u.email.toLowerCase() === adminEmail)) {
    return false;
  }

  db.users.push({
    id: `user-admin-${Date.now()}`,
    email: adminEmail,
    passwordHash: hashPassword(adminPass),
    name: "Operations Commander",
    phone: "",
    role: "admin",
    createdAt: new Date().toISOString(),
  });
  return true;
}

function getSubscribers(): Set<Subscriber> {
  if (!globalState.__rrSubscribers) {
    globalState.__rrSubscribers = new Set();
  }
  return globalState.__rrSubscribers;
}

export function subscribeToStore(fn: Subscriber): () => void {
  ensureDispatchTicker();
  const subs = getSubscribers();
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
}

export function broadcastChange(
  type: string,
  updatedAt: string,
  incidentId?: string
): void {
  for (const fn of getSubscribers()) {
    try {
      fn({ type, updatedAt, incidentId });
    } catch {
      // Ignore closed stream
    }
  }
}

function readFromDisk(): PlatformDatabase | null {
  try {
    if (!fs.existsSync(STORE_PATH)) return null;
    const raw = fs.readFileSync(STORE_PATH, "utf8");
    return JSON.parse(raw) as PlatformDatabase;
  } catch {
    return null;
  }
}

function writeToDisk(db: PlatformDatabase): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), "utf8");
    fs.renameSync(tmpPath, STORE_PATH);
  } catch {
    // Graceful degradation
  }
}

export async function refreshSupabaseStatus(): Promise<SupabaseStatus> {
  const status = await checkSupabaseStatus();
  globalState.__rrSupabaseStatus = status;
  return status;
}

function advanceAllPendingDispatches(db: PlatformDatabase, nowMs: number): boolean {
  let changed = false;
  for (const inc of db.incidents) {
    for (const disp of inc.dispatches) {
      if (disp.status === "OFFERED") {
        if (advanceDispatchPriority(disp, inc, db, nowMs)) {
          changed = true;
        }
      }
    }
  }
  return changed;
}

function ensureDispatchTicker(): void {
  if (globalState.__rrTicker) return;
  globalState.__rrTicker = setInterval(() => {
    const db = globalState.__rrDb;
    if (!db) return;

    const nowMs = Date.now();
    if (advanceAllPendingDispatches(db, nowMs)) {
      db.version += 1;
      db.lastUpdatedAt = new Date(nowMs).toISOString();
      writeToDisk(db);
      if (isSupabaseConfigured() && globalState.__rrSupabaseStatus === "CONNECTED") {
        void saveSnapshotToSupabase(db);
      }
      broadcastChange("DISPATCH_ADVANCED", db.lastUpdatedAt);
    }
  }, 1000);
}

export async function withDispatchLock<T>(
  lockKey: string,
  task: () => Promise<T>
): Promise<T> {
  if (!globalState.__rrLocks) {
    globalState.__rrLocks = new Map();
  }
  const locks = globalState.__rrLocks;
  const previous = locks.get(lockKey) ?? Promise.resolve();

  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  locks.set(lockKey, previous.then(() => current));

  await previous;
  try {
    return await task();
  } finally {
    release();
    if (locks.get(lockKey) === current) {
      locks.delete(lockKey);
    }
  }
}

export async function getDb(): Promise<PlatformDatabase> {
  ensureDispatchTicker();

  if (isSupabaseConfigured()) {
    const status =
      globalState.__rrSupabaseStatus ?? (await refreshSupabaseStatus());
    if (status === "CONNECTED") {
      const remote = await loadSnapshotFromSupabase();
      if (remote && (!globalState.__rrDb || remote.version >= globalState.__rrDb.version)) {
        globalState.__rrDb = remote;
      }
    }
  }

  if (!globalState.__rrDb) {
    const disk = readFromDisk();
    if (disk) {
      globalState.__rrDb = disk;
    } else {
      const empty = createEmptyDatabase();
      globalState.__rrDb = empty;
      writeToDisk(empty);
    }
  }

  const db = globalState.__rrDb;
  let dirty = bootstrapEnvAdmin(db);

  const nowMs = Date.now();
  if (advanceAllPendingDispatches(db, nowMs)) {
    dirty = true;
  }

  if (dirty) {
    db.version += 1;
    db.lastUpdatedAt = new Date(nowMs).toISOString();
    writeToDisk(db);
    if (isSupabaseConfigured() && globalState.__rrSupabaseStatus === "CONNECTED") {
      void saveSnapshotToSupabase(db);
    }
  }

  return db;
}

export async function mutateDb<T>(
  eventType: string,
  mutator: (db: PlatformDatabase) => T | Promise<T>,
  incidentId?: string
): Promise<T> {
  const db = await getDb();
  const result = await mutator(db);
  db.version += 1;
  db.lastUpdatedAt = new Date().toISOString();
  writeToDisk(db);
  if (isSupabaseConfigured()) {
    const saved = await saveSnapshotToSupabase(db);
    if (saved) globalState.__rrSupabaseStatus = "CONNECTED";
  }
  broadcastChange(eventType, db.lastUpdatedAt, incidentId);
  return result;
}

export function getSyncMode(): "SUPABASE" | "SHARED_SERVER" {
  return globalState.__rrSupabaseStatus === "CONNECTED"
    ? "SUPABASE"
    : "SHARED_SERVER";
}

export function getSupabaseStatusSync(): SupabaseStatus {
  return (
    globalState.__rrSupabaseStatus ??
    (isSupabaseConfigured() ? "SCHEMA_MISSING" : "NOT_CONFIGURED")
  );
}
