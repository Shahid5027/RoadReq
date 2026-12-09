import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/api-helpers";
import { runIncidentTriage } from "@/lib/diagnosis/engine";
import { MediaPayloadSchema, ValidServiceIds } from "@/lib/validation";

const DiagnoseSchema = z.object({
  description: z.string().min(4).max(1200),
  selectedServices: z.array(z.enum(ValidServiceIds)).default([]),
  media: z.array(MediaPayloadSchema).max(5).default([]),
});

export async function POST(request: Request) {
  const auth = await requireAuth(["customer", "admin"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = DiagnoseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid triage payload" },
        { status: 400 }
      );
    }

    const diagnosis = await runIncidentTriage({
      incidentId: `preview-${Date.now()}`,
      description: parsed.data.description,
      selectedServices: parsed.data.selectedServices,
      media: parsed.data.media,
    });

    return NextResponse.json({ diagnosis });
  } catch {
    return NextResponse.json({ error: "Failed to run triage" }, { status: 500 });
  }
}
