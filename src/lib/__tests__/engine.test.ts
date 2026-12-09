import assert from "node:assert/strict";
import { hashPassword, signSessionToken, verifyPassword, verifySessionToken } from "../auth";
import { runIncidentTriage } from "../diagnosis/engine";
import { rejectOfferByProvider } from "../dispatch/actions";
import { acceptOfferAtomically } from "../dispatch/accept";
import {
  advanceDispatchPriority,
  initializeDispatchMatching,
} from "../dispatch/engine";
import { evaluateAndRankProviders } from "../dispatch/scoring";
import { sanitizeIncidentForRole } from "../privacy";
import {
  assertValidLifecycleTransition,
  canTransitionLifecycle,
  deriveIncidentStatus,
} from "../state-machine";
import { createEmptyDatabase, withDispatchLock } from "../store";
import { makeDispatch, makeIncident, makeProvider } from "./fixtures";

async function runTests() {
  const hash = hashPassword("RoadResq2026!");
  assert.equal(verifyPassword("RoadResq2026!", hash), true);
  assert.equal(verifyPassword("InvalidPass", hash), false);
  const tok = signSessionToken({ userId: "u1", role: "provider", iat: Date.now() });
  assert.equal(verifySessionToken(tok)?.role, "provider");

  const db = createEmptyDatabase();
  const tyreNear = makeProvider({
    id: "p-tyre-1",
    name: "Tyre Near",
    lat: 12.945,
    lng: 77.6245,
    providerTypes: ["tyre_technician"],
    services: ["flat-tyre"],
  });
  const tyreFar = makeProvider({
    id: "p-tyre-2",
    name: "Tyre Far",
    lat: 12.965,
    lng: 77.6245,
    providerTypes: ["tyre_technician"],
    services: ["flat-tyre"],
  });
  const evWrongConnector = makeProvider({
    id: "p-ev-bad",
    name: "EV Type2 Only",
    lat: 12.938,
    lng: 77.6245,
    providerTypes: ["mobile_ev_operator"],
    services: ["mobile-ev-charging"],
    evConnectors: ["TYPE_2"],
  });
  const evMatch = makeProvider({
    id: "p-ev-1",
    name: "ChargeHop Van 1",
    lat: 12.95,
    lng: 77.6245,
    providerTypes: ["mobile_ev_operator"],
    services: ["mobile-ev-charging"],
    evConnectors: ["CCS2", "TYPE_2"],
  });
  const outOfRadius = makeProvider({
    id: "p-tyre-out",
    name: "Out Of Radius",
    lat: 13.2,
    lng: 77.6245,
    providerTypes: ["tyre_technician"],
    services: ["flat-tyre"],
    radiusKm: 5,
  });

  db.providerProfiles.push(tyreNear, tyreFar, evWrongConnector, evMatch, outOfRadius);

  const dTyre = makeDispatch("inc-1", "dsp-tyre", "flat-tyre");
  const dEv = makeDispatch("inc-1", "dsp-ev", "mobile-ev-charging");
  const incident = makeIncident("inc-1", [dTyre, dEv]);
  db.incidents.push(incident);

  const rankedEv = evaluateAndRankProviders({
    serviceId: "mobile-ev-charging",
    urgency: "CRITICAL",
    vehicle: incident.vehicle,
    customerLat: incident.location.lat,
    customerLng: incident.location.lng,
    providers: db.providerProfiles,
    incidents: db.incidents,
    excludeProviderIds: [],
    nowMs: Date.now(),
  });
  assert.equal(rankedEv.candidates.length, 1, "Only CCS2-compatible EV unit qualifies");
  assert.equal(rankedEv.candidates[0].provider.id, "p-ev-1");

  const t0 = Date.now();
  initializeDispatchMatching(dTyre, incident, db, t0);
  initializeDispatchMatching(dEv, incident, db, t0);

  assert.equal(dTyre.status, "OFFERED");
  assert.equal(dTyre.currentOfferProviderId, "p-tyre-1");
  assert.equal(dEv.status, "OFFERED");
  assert.equal(dEv.currentOfferProviderId, "p-ev-1");

  assert.equal(db.config.priorityWindowMs, 30000);
  // Before 30s: stays with Rank #1
  assert.equal(advanceDispatchPriority(dTyre, incident, db, t0 + 25000), false);
  // After 30s: moves to Rank #2 (timed-out provider NOT added to rejectedProviderIds)
  assert.equal(advanceDispatchPriority(dTyre, incident, db, t0 + 30200), true);
  assert.equal(dTyre.currentOfferProviderId, "p-tyre-2");
  assert.equal(dTyre.rejectedProviderIds.includes("p-tyre-1"), false);

  // If Rank #2 also times out before 5m deadline, auto-cycles to Cycle #2 (Rank #1 again!)
  assert.equal(advanceDispatchPriority(dTyre, incident, db, t0 + 60400), true);
  assert.equal(dTyre.cycleCount, 2);
  assert.equal(dTyre.status, "OFFERED");
  assert.equal(dTyre.currentOfferProviderId, "p-tyre-1");

  // Simultaneous acceptance race test in Cycle #2
  const [r1, r2] = await Promise.all([
    withDispatchLock(`incident:${incident.id}`, async () =>
      acceptOfferAtomically({
        dispatch: dTyre,
        incident,
        provider: tyreNear,
        db,
        nowMs: t0 + 61000,
      })
    ),
    withDispatchLock(`incident:${incident.id}`, async () =>
      acceptOfferAtomically({
        dispatch: dTyre,
        incident,
        provider: tyreFar,
        db,
        nowMs: t0 + 61000,
      })
    ),
  ]);
  assert.equal(r1.ok, true);
  assert.equal(r2.ok, false);
  assert.equal(dTyre.assignedProviderId, "p-tyre-1");

  // Test 5-minute cycle exhaustion -> NO_PROVIDER_AVAILABLE
  const dTimeout = makeDispatch("inc-1", "dsp-to", "flat-tyre");
  incident.dispatches.push(dTimeout);
  initializeDispatchMatching(dTimeout, incident, db, t0);
  // Advance past 5 minutes (t0 + 300_000) in steps
  for (let ts = t0 + 30500; ts <= t0 + 340000; ts += 30500) {
    advanceDispatchPriority(dTimeout, incident, db, ts);
  }
  assert.equal(dTimeout.status, "NO_PROVIDER_AVAILABLE");

  const rejRes = rejectOfferByProvider({
    dispatch: dEv,
    incident,
    provider: evMatch,
    reason: "Busy",
    db,
    nowMs: t0 + 1000,
  });
  assert.equal(rejRes.ok, true);
  assert.equal(dEv.status, "NO_PROVIDER_AVAILABLE");
  assert.ok(dEv.rejectedProviderIds.includes("p-ev-1"));

  const hiddenView = sanitizeIncidentForRole(incident, "provider", tyreFar.userId, tyreFar);
  assert.equal(hiddenView, null);
  const assignedView = sanitizeIncidentForRole(incident, "provider", tyreNear.userId, tyreNear);
  assert.equal(assignedView?.customerPhone, "+91 98450 99999");

  assert.equal(canTransitionLifecycle("ACCEPTED", "PROVIDER_EN_ROUTE"), true);
  assert.equal(canTransitionLifecycle("CREATED", "COMPLETED"), false);
  assert.throws(() => assertValidLifecycleTransition("CUSTOMER_CANCELLED", "ACCEPTED"));
  assert.equal(deriveIncidentStatus(incident.dispatches), "ACCEPTED");

  const diag = await runIncidentTriage({
    incidentId: "t1",
    description: "My EV has a flat tyre and low EV battery charge",
    media: [],
  });
  assert.ok(diag.recommendedServices.includes("flat-tyre"));
  assert.ok(diag.recommendedServices.includes("mobile-ev-charging"));

  console.log("All ROADRESQ x CHARGEHOP engine & concurrency tests passed!");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
