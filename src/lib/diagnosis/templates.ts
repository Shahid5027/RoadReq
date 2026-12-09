import { AIDiagnosis } from "@/types/platform";
import { ServiceCategoryId } from "@/types/services";

export interface TriageTemplate {
  keywords: string[];
  serviceId: ServiceCategoryId;
  identifiedProblem: string;
  possibleCauses: string[];
  severity: AIDiagnosis["severity"];
  estimatedCostMinInr: number;
  estimatedCostMaxInr: number;
  estimatedDurationMinutes: number;
  tools: string[];
  materials: Array<{ name: string; cost: number }>;
  precautions: string[];
  procedure: string[];
  confidencePercent: number;
}

export const TRIAGE_TEMPLATES: TriageTemplate[] = [
  {
    keywords: ["flat", "tyre", "tire", "puncture", "rim", "blowout", "air"],
    serviceId: "flat-tyre",
    identifiedProblem: "Flat or punctured tyre requiring roadside repair/swap",
    possibleCauses: [
      "Sharp debris puncture in tread or sidewall",
      "Leaking Schrader valve stem or corroded bead seal",
    ],
    severity: "HIGH",
    estimatedCostMinInr: 399,
    estimatedCostMaxInr: 1100,
    estimatedDurationMinutes: 30,
    tools: ["Hydraulic jack", "Torque wrench", "Tubeless plug kit", "12V inflator"],
    materials: [{ name: "Tubeless Seal Strip & Valve Core", cost: 160 }],
    precautions: [
      "Engage parking brake and deploy wheel chocks + hazard triangles.",
      "Never repair a sidewall tear; mount spare or tow instead.",
    ],
    procedure: [
      "Inspect tread & sidewall for puncture location and rim integrity.",
      "Plug tubeless puncture or swap to spare wheel, torque lug nuts to spec.",
    ],
    confidencePercent: 90,
  },
  {
    keywords: [
      "ev",
      "electric",
      "low battery",
      "charge",
      "charging",
      "soc",
      "ccs2",
      "range",
    ],
    serviceId: "mobile-ev-charging",
    identifiedProblem: "EV depleted high-voltage battery needing mobile boost",
    possibleCauses: [
      "State-of-charge exhausted below limp-home threshold",
      "Unavailable public fast charger along current route",
    ],
    severity: "URGENT",
    estimatedCostMinInr: 799,
    estimatedCostMaxInr: 2200,
    estimatedDurationMinutes: 35,
    tools: ["Mobile DC charger", "CCS2/Type-2 umbilical", "Insulated gloves"],
    materials: [{ name: "Emergency kWh Boost (10-15 kWh)", cost: 550 }],
    precautions: [
      "Confirm vehicle is in Park and charge port latch is clear of moisture.",
      "Do not force incompatible connector adapters.",
    ],
    procedure: [
      "Verify connector compatibility (CCS2 / Type-2) and 12V wake status.",
      "Deliver controlled DC boost sufficient to reach nearest ChargeHop hub.",
    ],
    confidencePercent: 89,
  },
  {
    keywords: ["dead battery", "jump", "jumpstart", "12v", "crank", "clicking"],
    serviceId: "battery-jumpstart",
    identifiedProblem: "12V auxiliary battery discharge preventing ignition",
    possibleCauses: [
      "Parasitic drain or cabin/headlights left active",
      "Aged lead-acid/AGM battery failing under load",
    ],
    severity: "MEDIUM",
    estimatedCostMinInr: 449,
    estimatedCostMaxInr: 950,
    estimatedDurationMinutes: 25,
    tools: ["Lithium jump pack", "Digital battery analyzer", "Terminal brush"],
    materials: [{ name: "Anti-corrosion terminal spray", cost: 90 }],
    precautions: [
      "Verify polarity strictly before clamping booster leads.",
      "Avoid cranking longer than 10 seconds per attempt.",
    ],
    procedure: [
      "Measure resting 12V voltage and inspect terminal clamps.",
      "Apply surge-protected boost and verify alternator charging voltage.",
    ],
    confidencePercent: 88,
  },
  {
    keywords: ["fuel", "petrol", "diesel", "empty", "gas", "ran out"],
    serviceId: "fuel-delivery",
    identifiedProblem: "Out-of-fuel roadside immobilization",
    possibleCauses: ["Fuel tank depleted or inaccurate fuel gauge float"],
    severity: "MEDIUM",
    estimatedCostMinInr: 349,
    estimatedCostMaxInr: 1200,
    estimatedDurationMinutes: 25,
    tools: ["UN-approved jerry can", "Anti-static funnel", "Spill mat"],
    materials: [{ name: "Emergency Fuel (5L Sealed)", cost: 550 }],
    precautions: [
      "Confirm petrol vs diesel before pouring; eliminate ignition sources.",
    ],
    procedure: [
      "Dispense sealed fuel safely and prime diesel fuel rail if required.",
      "Verify clean engine start and fuel pressure stability.",
    ],
    confidencePercent: 91,
  },
  {
    keywords: ["tow", "flatbed", "accident", "axle", "transmission", "immobilized"],
    serviceId: "emergency-towing",
    identifiedProblem: "Immobilized vehicle requiring flatbed or wheel-lift tow",
    possibleCauses: [
      "Drivetrain, transmission, or severe suspension/collision damage",
    ],
    severity: "URGENT",
    estimatedCostMinInr: 1200,
    estimatedCostMaxInr: 4200,
    estimatedDurationMinutes: 60,
    tools: ["Flatbed rollback", "Wheel straps", "EV transport skates"],
    materials: [],
    precautions: [
      "EVs and AWD vehicles must use flatbed or dollies to protect motors.",
    ],
    procedure: [
      "Engage tow-eye hook, winch smoothly onto flatbed, and 4-point tie-down.",
    ],
    confidencePercent: 87,
  },
  {
    keywords: ["stuck", "ditch", "mud", "sand", "winch", "recovery", "ramp"],
    serviceId: "vehicle-recovery",
    identifiedProblem: "Off-road or ditch entrapment requiring winch recovery",
    possibleCauses: ["Loss of traction on soft shoulder, ditch, or steep ramp"],
    severity: "URGENT",
    estimatedCostMinInr: 1600,
    estimatedCostMaxInr: 5500,
    estimatedDurationMinutes: 75,
    tools: ["Heavy recovery winch", "Snatch block", "Soft shackles"],
    materials: [],
    precautions: ["Clear bystanders outside winch line snap zone."],
    procedure: [
      "Rig frame recovery points, anchor winch truck, and extract steadily.",
    ],
    confidencePercent: 86,
  },
  {
    keywords: ["engine", "overheat", "coolant", "brake", "belt", "smoke", "leak"],
    serviceId: "mechanical-repair",
    identifiedProblem: "Mechanical or cooling system fault on roadside",
    possibleCauses: [
      "Coolant hose rupture, serpentine belt failure, or brake caliper lock",
    ],
    severity: "HIGH",
    estimatedCostMinInr: 599,
    estimatedCostMaxInr: 2400,
    estimatedDurationMinutes: 60,
    tools: ["OBD-II scanner", "Socket set", "Coolant pressure tester"],
    materials: [{ name: "Coolant / Belt / Hose Clamp Kit", cost: 450 }],
    precautions: ["Never open pressurized radiator cap while engine is hot."],
    procedure: [
      "Scan OBD fault codes, inspect belt/hose/brake assembly, and repair.",
    ],
    confidencePercent: 84,
  },
  {
    keywords: ["breakdown", "stalled", "wont start", "warning", "stranded"],
    serviceId: "breakdown-assistance",
    identifiedProblem: "General vehicle breakdown requiring roadside triage",
    possibleCauses: ["Electrical, sensor, fuel delivery, or ignition fault"],
    severity: "HIGH",
    estimatedCostMinInr: 499,
    estimatedCostMaxInr: 1400,
    estimatedDurationMinutes: 40,
    tools: ["OBD-II diagnostic tablet", "Multimeter", "Jump pack"],
    materials: [],
    precautions: ["Move vehicle off active lane if safe and deploy warning cone."],
    procedure: [
      "Perform multi-point diagnostic scan and stabilize vehicle for drive/tow.",
    ],
    confidencePercent: 82,
  },
];
