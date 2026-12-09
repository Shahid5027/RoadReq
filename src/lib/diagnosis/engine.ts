import fs from "node:fs";
import path from "node:path";
import { TRIAGE_TEMPLATES, TriageTemplate } from "@/lib/diagnosis/templates";
import { SERVICE_MAP } from "@/lib/services";
import { AIDiagnosis, UploadedMedia } from "@/types/platform";
import { ServiceCategoryId } from "@/types/services";

function buildFromTemplates(
  incidentId: string,
  matched: TriageTemplate[],
  selectedServices: ServiceCategoryId[],
  engineMode: AIDiagnosis["engineMode"]
): AIDiagnosis {
  const primary = matched[0] ?? TRIAGE_TEMPLATES[0];
  const recommended = Array.from(
    new Set([
      ...selectedServices,
      ...matched.map((m) => m.serviceId),
    ])
  ).slice(0, 4);

  const minCost = matched.reduce((s, m) => s + m.estimatedCostMinInr, 0);
  const maxCost = matched.reduce((s, m) => s + m.estimatedCostMaxInr, 0);
  const totalDuration = matched.reduce(
    (s, m) => s + m.estimatedDurationMinutes,
    0
  );

  return {
    id: `diag-${incidentId}`,
    incidentId,
    identifiedProblem:
      matched.length > 1
        ? `Multi-service incident: ${matched.map((m) => m.serviceId).join(" + ")}`
        : primary.identifiedProblem,
    recommendedServices: recommended,
    possibleCauses: matched.flatMap((m) => m.possibleCauses).slice(0, 4),
    severity: matched.some((m) => m.severity === "URGENT")
      ? "URGENT"
      : primary.severity,
    estimatedCostMinInr: minCost || primary.estimatedCostMinInr,
    estimatedCostMaxInr: maxCost || primary.estimatedCostMaxInr,
    estimatedDurationMinutes: totalDuration || primary.estimatedDurationMinutes,
    suggestedTools: matched
      .flatMap((m) => m.tools)
      .slice(0, 6)
      .map((name, idx) => ({ id: `tool-${incidentId}-${idx}`, name, available: false })),
    suggestedMaterials: matched
      .flatMap((m) => m.materials)
      .slice(0, 5)
      .map((m, idx) => ({
        id: `mat-${incidentId}-${idx}`,
        name: m.name,
        estimatedCostInr: m.cost,
        required: true,
      })),
    precautions: matched.flatMap((m) => m.precautions).slice(0, 4),
    suggestedProcedure: matched.flatMap((m) => m.procedure).slice(0, 5),
    confidencePercent: primary.confidencePercent,
    engineMode,
    disclaimer:
      "Preliminary triage estimate. Final charges depend on live dispatch distance and on-site findings.",
    createdAt: new Date().toISOString(),
  };
}

export async function runIncidentTriage(params: {
  incidentId: string;
  description: string;
  selectedServices?: ServiceCategoryId[];
  media: UploadedMedia[];
}): Promise<AIDiagnosis> {
  const { incidentId, description, selectedServices = [], media } = params;
  const normalized = `${description} ${media.map((m) => m.name).join(" ")}`.toLowerCase();

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    try {
      const live = await tryGeminiTriage({
        apiKey: geminiKey,
        incidentId,
        description,
        selectedServices,
        media,
      });
      if (live) return live;
    } catch {
      // Fallback safely to rule engine
    }
  }

  const scored = TRIAGE_TEMPLATES.map((t) => {
    let score = 0;
    for (const kw of t.keywords) {
      if (normalized.includes(kw)) score += kw.includes(" ") ? 3 : 2;
    }
    if (selectedServices.includes(t.serviceId)) score += 2;
    return { template: t, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const matched =
    scored.length > 0
      ? scored.slice(0, 2).map((s) => s.template)
      : [TRIAGE_TEMPLATES[7]];

  return buildFromTemplates(incidentId, matched, selectedServices, "RULE_ENGINE");
}

async function loadImageBase64(mediaItem: UploadedMedia): Promise<string | null> {
  try {
    if (mediaItem.storageBackend === "LOCAL_DISK" && mediaItem.storagePath) {
      const safeName = path.basename(mediaItem.storagePath);
      const localPath = path.join(process.cwd(), "data", "uploads", safeName);
      if (fs.existsSync(localPath)) {
        return fs.readFileSync(localPath).toString("base64");
      }
    }
  } catch {
    return null;
  }
  return null;
}

async function tryGeminiTriage(params: {
  apiKey: string;
  incidentId: string;
  description: string;
  selectedServices: ServiceCategoryId[];
  media: UploadedMedia[];
}): Promise<AIDiagnosis | null> {
  const { apiKey, incidentId, description, selectedServices, media } = params;
  const firstImage = media.find((m) => m.kind === "image");
  const validIds = Object.keys(SERVICE_MAP).join('", "');

  const parts: Array<Record<string, unknown>> = [
    {
      text: `You are ROADRESQ x CHARGEHOP roadside & EV triage engine.
Description: "${description}"
Selected services hint: "${selectedServices.join(", ") || "none"}"
Return ONLY valid JSON:
{
  "identifiedProblem": "short summary",
  "recommendedServices": ["${validIds}"],
  "possibleCauses": ["cause 1"],
  "severity": "LOW" | "MEDIUM" | "HIGH" | "URGENT",
  "estimatedCostMinInr": number,
  "estimatedCostMaxInr": number,
  "estimatedDurationMinutes": number,
  "tools": ["tool 1"],
  "materials": [{"name": "part", "cost": number}],
  "precautions": ["precaution 1"],
  "procedure": ["step 1"],
  "confidencePercent": number
}`,
    },
  ];

  if (firstImage) {
    const base64 = await loadImageBase64(firstImage);
    if (base64) {
      parts.push({
        inlineData: { mimeType: firstImage.mimeType || "image/jpeg", data: base64 },
      });
    }
  }

  const endpoint =
    "https://generativelanguage.googleapis.com/v1beta/models/" +
    `gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
    }),
  });
  if (!res.ok) return null;

  const payload = await res.json();
  const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) return null;
  const parsed = JSON.parse(
    String(rawText).replace(/^```json\s*/i, "").replace(/\s*```$/i, "").trim()
  );

  const validServices = (
    Array.isArray(parsed.recommendedServices) ? parsed.recommendedServices : []
  ).filter((id: string): id is ServiceCategoryId => Boolean(SERVICE_MAP[id as ServiceCategoryId]));

  const minCost = Math.max(200, Number(parsed.estimatedCostMinInr) || 499);
  const maxCost = Math.max(minCost, Number(parsed.estimatedCostMaxInr) || minCost + 600);

  return {
    id: `diag-${incidentId}`,
    incidentId,
    identifiedProblem: String(parsed.identifiedProblem || "Roadside / EV incident"),
    recommendedServices:
      validServices.length > 0 ? validServices : selectedServices.length > 0 ? selectedServices : ["breakdown-assistance"],
    possibleCauses: Array.isArray(parsed.possibleCauses) ? parsed.possibleCauses.slice(0, 4) : [],
    severity: ["LOW", "MEDIUM", "HIGH", "URGENT"].includes(parsed.severity)
      ? parsed.severity
      : "HIGH",
    estimatedCostMinInr: minCost,
    estimatedCostMaxInr: maxCost,
    estimatedDurationMinutes: Math.max(15, Number(parsed.estimatedDurationMinutes) || 35),
    suggestedTools: (Array.isArray(parsed.tools) ? parsed.tools : []).map(
      (name: string, i: number) => ({ id: `tool-${incidentId}-${i}`, name: String(name), available: false })
    ),
    suggestedMaterials: (Array.isArray(parsed.materials) ? parsed.materials : []).map(
      (m: { name?: string; cost?: number }, i: number) => ({
        id: `mat-${incidentId}-${i}`,
        name: String(m.name || "Standard item"),
        estimatedCostInr: Number(m.cost) || 150,
        required: true,
      })
    ),
    precautions: Array.isArray(parsed.precautions) ? parsed.precautions : [],
    suggestedProcedure: Array.isArray(parsed.procedure) ? parsed.procedure : [],
    confidencePercent: Math.max(55, Math.min(96, Number(parsed.confidencePercent) || 85)),
    engineMode: "GEMINI_VISION",
    disclaimer:
      "AI-assisted preliminary roadside triage. Final scope confirmed by the assigned responder.",
    createdAt: new Date().toISOString(),
  };
}
