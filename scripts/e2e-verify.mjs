import assert from "node:assert/strict";

const BASE = process.env.ROADRESQ_TEST_URL || "http://127.0.0.1:3100";

function extractCookie(res) {
  const raw = res.headers.get("set-cookie");
  return raw ? raw.split(";")[0] : "";
}

async function api(path, options = {}) {
  const { cookie, body, method = "GET" } = options;
  const headers = { "Content-Type": "application/json" };
  if (cookie) headers.Cookie = cookie;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  return { status: res.status, data, cookie: extractCookie(res) };
}

async function main() {
  const ts = Date.now();

  const adminSetup = await api("/api/auth/admin-setup", {
    method: "POST",
    body: {
      name: "Ops Commander",
      email: `admin.${ts}@roadresq.test`,
      password: "AdminPassword123",
    },
  });
  assert.equal(adminSetup.status, 201);
  const adminCookie = adminSetup.cookie;

  const cust = await api("/api/auth/register", {
    method: "POST",
    body: {
      role: "customer",
      name: "Karthik Motorist",
      email: `cust.${ts}@roadresq.test`,
      phone: "+91 98450 11111",
      password: "Password123",
      areaName: "Koramangala",
      address: "80 Feet Road, Koramangala",
      lat: 12.9352,
      lng: 77.6245,
      locationSource: "MAP_PIN",
    },
  });
  assert.equal(cust.status, 201);
  const custCookie = cust.cookie;

  const tyreTech = await api("/api/auth/register", {
    method: "POST",
    body: {
      role: "provider",
      fullName: "Ramesh Tyre",
      email: `tyre.${ts}@roadresq.test`,
      phone: "+91 99000 10001",
      password: "Password123",
      businessName: "RapidTyre Unit",
      areaName: "Koramangala",
      address: "6th Block Koramangala",
      lat: 12.942,
      lng: 77.6245,
      providerTypes: ["tyre_technician"],
      services: ["flat-tyre"],
      serviceRadiusKm: 15,
    },
  });
  assert.equal(tyreTech.status, 201);

  const evVan = await api("/api/auth/register", {
    method: "POST",
    body: {
      role: "provider",
      fullName: "Meera EV",
      email: `ev.${ts}@roadresq.test`,
      phone: "+91 99000 10002",
      password: "Password123",
      businessName: "ChargeHop Van 1",
      areaName: "HSR Layout",
      address: "Sector 1 HSR",
      lat: 12.922,
      lng: 77.6345,
      providerTypes: ["mobile_ev_operator", "charging_station"],
      services: ["mobile-ev-charging", "ev-low-battery-rescue"],
      serviceRadiusKm: 20,
      evConnectors: ["CCS2", "TYPE_2"],
      maxChargingKw: 60,
    },
  });
  assert.equal(evVan.status, 201);

  // Admin approves both providers
  for (const pid of [tyreTech.data.providerProfile.id, evVan.data.providerProfile.id]) {
    const appRes = await api(`/api/providers/${pid}`, {
      method: "PATCH",
      cookie: adminCookie,
      body: { approvalStatus: "APPROVED" },
    });
    assert.equal(appRes.status, 200);
  }

  // Verify ChargeHop station discovery returns the station
  const stRes = await api("/api/stations?connector=CCS2&available=true");
  assert.equal(stRes.status, 200);
  assert.ok(stRes.data.stations.length >= 1);

  // Customer creates multi-service incident (flat-tyre + mobile-ev-charging)
  const incRes = await api("/api/incidents", {
    method: "POST",
    cookie: custCookie,
    body: {
      title: "EV tyre flat + 5% battery",
      description: "Rear tyre punctured and low EV charge",
      services: ["flat-tyre", "mobile-ev-charging"],
      urgency: "CRITICAL",
      vehicle: {
        vehicleClass: "SUV",
        fuelType: "EV",
        makeModel: "MG ZS EV",
        plateNumber: "KA01EV9999",
        evConnector: "CCS2",
        batteryPercent: 5,
      },
      location: {
        areaName: "Koramangala",
        address: "80 Feet Road, Koramangala",
        lat: 12.9352,
        lng: 77.6245,
        source: "GPS",
      },
    },
  });
  assert.equal(incRes.status, 201);
  const inc = incRes.data.incident;
  assert.equal(inc.dispatches.length, 2);

  const tyreDisp = inc.dispatches.find((d) => d.serviceId === "flat-tyre");
  const evDisp = inc.dispatches.find((d) => d.serviceId === "mobile-ev-charging");

  // RBAC: Customer cannot accept dispatch
  const rbacFail = await api(
    `/api/incidents/${inc.id}/dispatches/${tyreDisp.id}/respond`,
    { method: "POST", cookie: custCookie, body: { action: "accept" } }
  );
  assert.equal(rbacFail.status, 403);

  // Providers accept and progress their independent dispatches
  const accTyre = await api(
    `/api/incidents/${inc.id}/dispatches/${tyreDisp.id}/respond`,
    { method: "POST", cookie: tyreTech.cookie, body: { action: "accept" } }
  );
  assert.equal(accTyre.status, 200);

  const accEv = await api(
    `/api/incidents/${inc.id}/dispatches/${evDisp.id}/respond`,
    { method: "POST", cookie: evVan.cookie, body: { action: "accept" } }
  );
  assert.equal(accEv.status, 200);

  for (const [disp, cookie] of [
    [tyreDisp, tyreTech.cookie],
    [evDisp, evVan.cookie],
  ]) {
    for (const action of ["en_route", "arrived", "start", "complete"]) {
      const sRes = await api(
        `/api/incidents/${inc.id}/dispatches/${disp.id}/status`,
        { method: "PATCH", cookie, body: { action } }
      );
      assert.equal(sRes.status, 200);
    }
  }

  // Customer pays and rates
  const payRes = await api(`/api/incidents/${inc.id}/payment`, {
    method: "POST",
    cookie: custCookie,
    body: { method: "UPI" },
  });
  assert.equal(payRes.status, 200);
  assert.equal(payRes.data.incident.payment.status, "PAID");

  const revRes = await api(`/api/incidents/${inc.id}/review`, {
    method: "POST",
    cookie: custCookie,
    body: { rating: 5, comment: "Fast multi-unit rescue!" },
  });
  assert.equal(revRes.status, 201);

  console.log("E2E ROADRESQ x CHARGEHOP API verification passed!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
