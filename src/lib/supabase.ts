import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { PlatformDatabase } from "@/types/platform";

export type SupabaseStatus =
  | "NOT_CONFIGURED"
  | "SCHEMA_MISSING"
  | "CONNECTED"
  | "ERROR";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      (process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim())
  );
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !key) return null;

  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function checkSupabaseStatus(): Promise<SupabaseStatus> {
  if (!isSupabaseConfigured()) return "NOT_CONFIGURED";
  const client = getSupabaseAdminClient();
  if (!client) return "NOT_CONFIGURED";

  try {
    const { error } = await client
      .from("roadresq_state")
      .select("id")
      .limit(1);

    if (!error) return "CONNECTED";
    if (
      error.code === "PGRST205" ||
      error.message?.includes("Could not find the table")
    ) {
      return "SCHEMA_MISSING";
    }
    return "ERROR";
  } catch {
    return "ERROR";
  }
}

export async function loadSnapshotFromSupabase(): Promise<PlatformDatabase | null> {
  const client = getSupabaseAdminClient();
  if (!client) return null;

  try {
    const { data, error } = await client
      .from("roadresq_state")
      .select("payload")
      .eq("id", "primary")
      .maybeSingle();

    if (error || !data?.payload) return null;
    return data.payload as PlatformDatabase;
  } catch {
    return null;
  }
}

export async function saveSnapshotToSupabase(
  db: PlatformDatabase
): Promise<boolean> {
  const client = getSupabaseAdminClient();
  if (!client) return false;

  try {
    const { error } = await client.from("roadresq_state").upsert(
      {
        id: "primary",
        payload: db,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );
    if (error) return false;
    void syncNormalizedTables(client, db);
    return true;
  } catch {
    return false;
  }
}

export async function uploadMediaToSupabaseStorage(params: {
  storagePath: string;
  buffer: Buffer;
  contentType: string;
}): Promise<string | null> {
  const client = getSupabaseAdminClient();
  if (!client) return null;

  try {
    const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || "roadresq-media";
    const { error } = await client.storage
      .from(bucket)
      .upload(params.storagePath, params.buffer, {
        contentType: params.contentType,
        upsert: false,
      });

    if (error) return null;
    const { data } = client.storage.from(bucket).getPublicUrl(params.storagePath);
    return data?.publicUrl ?? null;
  } catch {
    return null;
  }
}

async function syncNormalizedTables(
  client: SupabaseClient,
  db: PlatformDatabase
): Promise<void> {
  try {
    if (db.users.length > 0) {
      await client.from("users").upsert(
        db.users.map((u) => ({
          id: u.id,
          email: u.email,
          password_hash: u.passwordHash,
          name: u.name,
          phone: u.phone,
          role: u.role,
          created_at: u.createdAt,
        })),
        { onConflict: "id" }
      );
    }

    if (db.providerProfiles.length > 0) {
      await client.from("provider_profiles").upsert(
        db.providerProfiles.map((p) => ({
          id: p.id,
          user_id: p.userId,
          full_name: p.fullName,
          phone: p.phone,
          business_name: p.businessName,
          provider_types: p.providerTypes,
          services: p.services,
          service_radius_km: p.serviceRadiusKm,
          is_online: p.isOnline,
          is_suspended: p.isSuspended,
          max_active_jobs: p.maxActiveJobs,
          approval_status: p.approvalStatus,
          created_at: p.createdAt,
        })),
        { onConflict: "id" }
      );
    }

    if (db.incidents.length > 0) {
      await client.from("incidents").upsert(
        db.incidents.map((inc) => ({
          id: inc.id,
          reference_code: inc.referenceCode,
          customer_id: inc.customerId,
          title: inc.title,
          urgency: inc.urgency,
          status: inc.status,
          area_name: inc.location.areaName,
          lat: inc.location.lat,
          lng: inc.location.lng,
          created_at: inc.createdAt,
          updated_at: inc.updatedAt,
        })),
        { onConflict: "id" }
      );
    }
  } catch {
    // Non-fatal mirror
  }
}
