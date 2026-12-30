import type { Patient, RecordItem } from "@shared/schema";
import data from "./demo-data.json";

// Stands in for the server in the static GitHub Pages build. It answers the same
// /api requests from a saved copy of the synthetic demo data. Nothing is stored,
// so reloading the page resets the demo.

const PREPPED_PATIENT = "PT-104"; // Starts ready, so visitors see a finished example
const UPDATED_PATIENT = "PT-102";
const LOADING_DELAY_MS = 1200;

const saved = data.patients as unknown as Patient[];
const records = data.records as RecordItem[];

const patients: Patient[] = saved.map((p) =>
  p.patientId === PREPPED_PATIENT
    ? p
    : {
        ...p,
        summary: null,
        dashboard: null,
        status: p.patientId === UPDATED_PATIENT ? "New updates" : "Not prepped",
      },
);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function respond(path: string): Promise<Response> {
  if (path === "/api/patients") return json(patients);

  const [, id, action] = path.match(/^\/api\/patients\/([^/]+)(?:\/([^/]+))?$/) ?? [];
  const patient = patients.find((p) => p.patientId === id);
  const source = saved.find((p) => p.patientId === id);
  if (!patient || !source) return json({ message: "Not found" }, 404);

  switch (action) {
    case undefined:
      return json(patient);
    case "records":
      return json(records.filter((r) => r.patientId === id));
    case "dashboard":
      return patient.dashboard
        ? json(patient.dashboard)
        : json({ message: "Dashboard not yet generated" }, 404);
    case "generate_summary":
      await new Promise((resolve) => setTimeout(resolve, LOADING_DELAY_MS));
      patient.summary = source.summary;
      patient.status = "Ready";
      return json(patient.summary);
    case "generate_dashboard":
      await new Promise((resolve) => setTimeout(resolve, LOADING_DELAY_MS));
      patient.dashboard = source.dashboard;
      return json(patient.dashboard);
    default:
      return json({ message: "Not found" }, 404);
  }
}

export function installStaticApi() {
  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) =>
    typeof input === "string" && input.startsWith("/api/")
      ? respond(input)
      : realFetch(input, init);
}
