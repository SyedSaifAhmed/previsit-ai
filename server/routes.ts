import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { db } from "./db";
import { patients, records, chunks, type DashboardResponse } from "@shared/schema";
import { eq } from "drizzle-orm";
import OpenAI from "openai";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

// Seed Data
async function seedDatabase() {
  const existingPatients = await storage.getPatients();
  if (existingPatients.length > 0) return;

  console.log("Seeding database with synthetic patients...");

  // Patient 1: John Doe (Diabetes/Hypertension follow-up)
  const p1 = await storage.createPatient({
    patientId: "PT-101",
    name: "John Doe",
    appointmentTime: "09:00 AM",
    visitReason: "Diabetes & Hypertension Follow-up",
    status: "Not prepped",
  });

  // Records for P1
  const p1_docs = [
    {
      sourceId: "DOC-101-01",
      patientId: "PT-101",
      title: "Visit Note - Primary Care",
      category: "Note",
      date: "2025-09-01",
      fullText: `Patient: John Doe\nDate: 2025-09-01\nSubject: Routine Checkup\n\nBP: 145/90. Patient reports missing meds occasionally. HbA1c is 7.2%. Plan: Increase Metformin to 1000mg BID. Encouraged lifestyle changes.`
    },
    {
      sourceId: "DOC-101-02",
      patientId: "PT-101",
      title: "Lab Panel",
      category: "Lab",
      date: "2025-11-12",
      fullText: `Patient: John Doe\nDate: 2025-11-12\n\nMetabolic Panel:\nGlucose: 110 mg/dL (High)\nHbA1c: 6.8% (Improved)\nCreatinine: 1.1 mg/dL\n\nLipid Panel:\nLDL: 130 mg/dL\nHDL: 40 mg/dL`
    },
    {
      sourceId: "DOC-101-03",
      patientId: "PT-101",
      title: "Visit Note - Cardiology",
      category: "Note",
      date: "2025-10-01",
      fullText: `Patient: John Doe\nDate: 2025-10-01\nSubject: Cardiology Consult\n\nBP: 135/85. Patient complains of mild shortness of breath on exertion. ECG shows normal sinus rhythm. Will order Stress Test if symptoms persist.`
    }
  ];

  for (const doc of p1_docs) {
    await storage.createRecord(doc);
    // Chunking (simplified: 1 chunk per doc for small demo docs, or simple split)
    const chunkId = `CHK-${doc.sourceId}-01`;
    await storage.createChunk({
      chunkId: chunkId,
      sourceId: doc.sourceId,
      text: doc.fullText
    });
  }

    // Patient 2: Jane Smith (Thyroid)
    await storage.createPatient({
        patientId: "PT-102",
        name: "Jane Smith",
        appointmentTime: "10:30 AM",
        visitReason: "Fatigue & Weight Gain",
        status: "New updates",
    });

    const p2_docs = [
        {
            sourceId: "DOC-102-01",
            patientId: "PT-102",
            title: "Visit Note",
            category: "Note",
            date: "2025-08-15",
            fullText: "Patient: Jane Smith\nDate: 2025-08-15\n\nPatient reports increasing fatigue and weight gain (5 lbs in 2 months). Denies changes in diet. TSH ordered."
        },
        {
            sourceId: "DOC-102-02",
            patientId: "PT-102",
            title: "Lab Results - Thyroid",
            category: "Lab",
            date: "2025-08-16",
            fullText: "Patient: Jane Smith\nDate: 2025-08-16\n\nTSH: 8.5 uIU/mL (High)\nFree T4: 0.8 ng/dL (Low Normal)\n\nInterpretation: Subclinical Hypothyroidism."
        }
    ];

     for (const doc of p2_docs) {
        await storage.createRecord(doc);
        const chunkId = `CHK-${doc.sourceId}-01`;
        await storage.createChunk({
            chunkId: chunkId,
            sourceId: doc.sourceId,
            text: doc.fullText
        });
    }


  // Patient 3: Robert Martinez (Post-surgery follow-up)
  await storage.createPatient({
    patientId: "PT-103",
    name: "Robert Martinez",
    appointmentTime: "02:00 PM",
    visitReason: "Post-Surgical Follow-up (Knee)",
    status: "Not prepped",
  });

  const p3_docs = [
    {
      sourceId: "DOC-103-01",
      patientId: "PT-103",
      title: "Surgical Report - Right Knee Arthroscopy",
      category: "Note",
      date: "2025-10-20",
      fullText: "Patient: Robert Martinez\nDate: 2025-10-20\nProcedure: Right Knee Arthroscopy with Partial Meniscectomy\n\nFindings: Medial meniscus tear, Grade II chondromalacia of medial femoral condyle.\nProcedure: Partial meniscectomy performed without complications. No ligament damage observed.\nEstimated blood loss: Minimal.\nDisposition: Discharged same day in stable condition."
    },
    {
      sourceId: "DOC-103-02",
      patientId: "PT-103",
      title: "Post-Op Visit Note",
      category: "Note",
      date: "2025-11-03",
      fullText: "Patient: Robert Martinez\nDate: 2025-11-03\nSubject: 2-week Post-Op Follow-up\n\nIncision healing well, no signs of infection. Mild swelling remains. Patient reports pain level 3/10 (down from 7/10 post-op). ROM: 0-110 degrees flexion. Started physical therapy. Ibuprofen 600mg TID for pain management."
    },
    {
      sourceId: "DOC-103-03",
      patientId: "PT-103",
      title: "Imaging - Right Knee MRI (Pre-Op)",
      category: "Imaging",
      date: "2025-10-05",
      fullText: "Patient: Robert Martinez\nDate: 2025-10-05\nStudy: MRI Right Knee without contrast\n\nFindings:\n- Complex tear of the posterior horn of the medial meniscus.\n- Small joint effusion.\n- ACL and PCL intact.\n- No bone marrow edema.\n\nImpression: Medial meniscus tear requiring surgical evaluation."
    },
    {
      sourceId: "DOC-103-04",
      patientId: "PT-103",
      title: "Medication List",
      category: "Medication",
      date: "2025-11-03",
      fullText: "Patient: Robert Martinez\nDate: 2025-11-03\n\nCurrent Medications:\n1. Ibuprofen 600mg - Three times daily with food (for post-surgical pain)\n2. Acetaminophen 500mg - As needed for breakthrough pain\n3. Lisinopril 10mg - Once daily (for hypertension)\n4. Aspirin 81mg - Once daily"
    }
  ];

  for (const doc of p3_docs) {
    await storage.createRecord(doc);
    const chunkId = `CHK-${doc.sourceId}-01`;
    await storage.createChunk({
      chunkId: chunkId,
      sourceId: doc.sourceId,
      text: doc.fullText
    });
  }

  // Add more records to Patient 1 (medications, imaging)
  const p1_extra = [
    {
      sourceId: "DOC-101-04",
      patientId: "PT-101",
      title: "Medication List",
      category: "Medication",
      date: "2025-11-12",
      fullText: "Patient: John Doe\nDate: 2025-11-12\n\nCurrent Medications:\n1. Metformin 1000mg - Twice daily (for Type 2 Diabetes)\n2. Lisinopril 20mg - Once daily (for Hypertension)\n3. Atorvastatin 40mg - Once daily at bedtime (for Hyperlipidemia)\n4. Aspirin 81mg - Once daily"
    },
    {
      sourceId: "DOC-101-05",
      patientId: "PT-101",
      title: "Chest X-Ray Report",
      category: "Imaging",
      date: "2025-10-01",
      fullText: "Patient: John Doe\nDate: 2025-10-01\nStudy: PA and Lateral Chest X-Ray\n\nFindings:\n- Heart size is at the upper limits of normal.\n- Lungs are clear bilaterally. No infiltrates or effusions.\n- No pneumothorax.\n- Mediastinal contours are normal.\n\nImpression: Borderline cardiomegaly. No acute cardiopulmonary disease."
    }
  ];

  for (const doc of p1_extra) {
    await storage.createRecord(doc);
    const chunkId = `CHK-${doc.sourceId}-01`;
    await storage.createChunk({
      chunkId: chunkId,
      sourceId: doc.sourceId,
      text: doc.fullText
    });
  }

  // Add more records to Patient 2
  const p2_extra = [
    {
      sourceId: "DOC-102-03",
      patientId: "PT-102",
      title: "Medication List",
      category: "Medication",
      date: "2025-09-01",
      fullText: "Patient: Jane Smith\nDate: 2025-09-01\n\nCurrent Medications:\n1. Levothyroxine 50mcg - Once daily on empty stomach (started for subclinical hypothyroidism)\n2. Vitamin D3 2000 IU - Once daily\n3. Calcium Carbonate 600mg - Twice daily"
    },
    {
      sourceId: "DOC-102-04",
      patientId: "PT-102",
      title: "Follow-up Visit Note",
      category: "Note",
      date: "2025-11-10",
      fullText: "Patient: Jane Smith\nDate: 2025-11-10\nSubject: Thyroid Follow-up\n\nPatient reports moderate improvement in energy since starting Levothyroxine. Weight stable. Repeat TSH ordered.\nPlan: Continue current medications. Follow up with lab results."
    },
    {
      sourceId: "DOC-102-05",
      patientId: "PT-102",
      title: "Lab Results - Follow-up",
      category: "Lab",
      date: "2025-11-11",
      fullText: "Patient: Jane Smith\nDate: 2025-11-11\n\nTSH: 4.2 uIU/mL (Improved from 8.5)\nFree T4: 1.1 ng/dL (Normal)\nVitamin D: 35 ng/mL (Normal)\n\nCBC within normal limits."
    }
  ];

  for (const doc of p2_extra) {
    await storage.createRecord(doc);
    const chunkId = `CHK-${doc.sourceId}-01`;
    await storage.createChunk({
      chunkId: chunkId,
      sourceId: doc.sourceId,
      text: doc.fullText
    });
  }

  console.log("Seeding complete.");
}


export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // Seed data on startup
  seedDatabase();

  app.get(api.patients.list.path, async (req, res) => {
    const patients = await storage.getPatients();
    res.json(patients);
  });

  app.get(api.patients.get.path, async (req, res) => {
    const patient = await storage.getPatient(req.params.id);
    if (!patient) return res.status(404).json({ message: "Patient not found" });
    res.json(patient);
  });

  app.get(api.patients.records.path, async (req, res) => {
    const records = await storage.getRecords(req.params.id);
    res.json(records);
  });

  app.get(api.records.get.path, async (req, res) => {
    const record = await storage.getRecord(req.params.id);
    if (!record) return res.status(404).json({ message: "Record not found" });
    res.json(record);
  });

  // Dashboard GET - return cached dashboard
  app.get(api.dashboard.get.path, async (req, res) => {
    const patient = await storage.getPatient(req.params.id);
    if (!patient) return res.status(404).json({ message: "Patient not found" });
    if (!patient.dashboard) return res.status(404).json({ message: "Dashboard not yet generated" });
    res.json(patient.dashboard);
  });

  // Dashboard POST - generate dashboard via LLM
  app.post(api.dashboard.generate.path, async (req, res) => {
    const patientId = req.params.id;
    const patient = await storage.getPatient(patientId);
    if (!patient) return res.status(404).json({ message: "Patient not found" });

    const patientRecords = await storage.getRecords(patientId);
    if (patientRecords.length === 0) {
      const emptyDashboard: DashboardResponse = {
        patient_id: patientId,
        clinicalPanels: [
          { title: "Presenting Issues", items: [{ text: "Not available in the record.", citations: [] }], available: false },
          { title: "Documented Diagnosis", items: [{ text: "Not available in the record.", citations: [] }], available: false },
          { title: "Documented Prognosis / Future Outlook / Plan", items: [{ text: "Not available in the record.", citations: [] }], available: false },
        ],
        metrics: [],
      };
      await storage.updatePatientDashboard(patientId, emptyDashboard);
      return res.json(emptyDashboard);
    }

    let allChunks: any[] = [];
    for (const rec of patientRecords) {
      const chks = await storage.getChunksBySourceId(rec.sourceId);
      allChunks.push(...chks);
    }

    const contextText = allChunks.map(c => `[SourceID: ${c.sourceId} | ChunkID: ${c.chunkId}]\n${c.text}`).join("\n\n---\n\n");

    const dashboardSystemPrompt = `
You are a specialized medical data extraction assistant. Your task is to extract structured dashboard data from patient records.

NON-NEGOTIABLE RULES:
1. STRICT GROUNDING: Only use data explicitly stated in the provided records. Do NOT infer, predict, or use external knowledge.
2. CITATIONS: Every claim must include at least one citation with source_id, chunk_id, and a verbatim quote from the record.
3. MISSING INFO: If information is not explicitly documented, set available=false and text="Not available in the record."
4. Do NOT infer or predict diagnosis or prognosis. Only report what is explicitly documented.
5. JSON OUTPUT: Return strict JSON matching the schema below. No markdown code blocks.

JSON SCHEMA:
{
  "patient_id": "string",
  "clinicalPanels": [
    {
      "title": "Presenting Issues",
      "items": [{ "text": "string (copied/summarized from record)", "citations": [{ "source_id": "string", "chunk_id": "string", "quote": "verbatim excerpt" }] }],
      "available": true/false
    },
    {
      "title": "Documented Diagnosis",
      "items": [...],
      "available": true/false
    },
    {
      "title": "Documented Prognosis / Future Outlook / Plan",
      "items": [...],
      "available": true/false
    }
  ],
  "metrics": [
    {
      "label": "string (e.g. HbA1c, BP Systolic, LDL, etc.)",
      "unit": "string (e.g. %, mg/dL, mmHg)",
      "dataPoints": [
        { "date": "YYYY-MM-DD", "value": number, "unit": "string", "source_id": "string", "chunk_id": "string", "quote": "verbatim excerpt showing the numeric value" }
      ]
    }
  ]
}

METRIC EXTRACTION RULES:
- Only extract numeric values that are explicitly stated with units in the records.
- For blood pressure, split into separate "BP Systolic" and "BP Diastolic" metrics.
- Each metric must have at least one data point with a date.
- Sort data points chronologically within each metric.
- Common metrics to look for: HbA1c, Glucose, LDL, HDL, Creatinine, TSH, Free T4, BP, Weight, BMI, Vitamin D.
- Only include metrics that actually exist in the records. Do not fabricate values.
- Each data point MUST include chunk_id and a verbatim quote from the record showing the numeric value. This is mandatory for citation integrity.
`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-5.1",
        messages: [
          { role: "system", content: dashboardSystemPrompt },
          { role: "user", content: `Patient ID: ${patientId}\n\nRECORDS:\n${contextText}` }
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 8192,
      });

      const dashboardJson = JSON.parse(response.choices[0].message.content || "{}") as DashboardResponse;

      await storage.updatePatientDashboard(patientId, dashboardJson);
      res.json(dashboardJson);
    } catch (error) {
      console.error("Dashboard Generation Error:", error);
      res.status(500).json({ message: "Failed to generate dashboard" });
    }
  });

  app.post(api.patients.generateSummary.path, async (req, res) => {
    const patientId = req.params.id;
    const patient = await storage.getPatient(patientId);
    if (!patient) return res.status(404).json({ message: "Patient not found" });

    // 1. Retrieve records and chunks
    const records = await storage.getRecords(patientId);
    if (records.length === 0) {
        return res.json({
            patient_id: patientId,
            sections: [{ title: "Missing or unclear information", items: [{ claim: "No records found for this patient.", citations: [] }] }],
            warnings: ["No records found"]
        });
    }

    // 2. Retrieve relevant chunks (Simple retrieval: Get all chunks for this patient for MVP accuracy, or Top-K)
    // Ideally we vector search. For this MVP with small data, we can pass all chunks context if small enough,
    // OR we can simulate retrieval. Let's do a simple "get all chunks for this patient" because the contexts are small.
    // If we had a query, we would embed it and search. Here, we're "summarizing the whole chart".
    // So passing ALL chunks for the patient is actually better for a holistic summary than Top-K query-less retrieval.

    let allChunks: any[] = [];
    for (const rec of records) {
        const chunks = await storage.getChunksBySourceId(rec.sourceId);
        allChunks.push(...chunks);
    }

    // Context formatting
    const contextText = allChunks.map(c => `[SourceID: ${c.sourceId} | ChunkID: ${c.chunkId}]\n${c.text}`).join("\n\n---\n\n");

    // 3. LLM Call
    const systemPrompt = `
You are a specialized medical assistant. Your task is to generate a structured pre-visit summary for a doctor using ONLY the provided patient records.

NON-NEGOTIABLE RULES:
1. STRICT GROUNDING: You must ONLY use the provided text. Do not use external knowledge.
2. CITATIONS: Every factual claim must have a citation. A citation consists of the SourceID and ChunkID from the provided text, and the VERBATIM quote.
3. MISSING INFO: If information is not in the records (e.g., "Latest LDL"), explicitly list it in the "Missing or unclear information" section.
4. JSON OUTPUT: You must output STRICT JSON matching the schema provided. No markdown code blocks, just raw JSON.

JSON SCHEMA:
{
  "patient_id": "string",
  "sections": [
    {
      "title": "What changed since last visit",
      "items": [
        {
          "claim": "string",
          "citations": [
            {
              "source_id": "string",
              "chunk_id": "string",
              "quote": "string (verbatim excerpt)"
            }
          ]
        }
      ]
    },
    {
      "title": "Key trends over time",
      "items": []
    },
    {
      "title": "Important context for the upcoming visit",
      "items": []
    },
    {
      "title": "Missing or unclear information",
      "items": []
    }
  ],
  "warnings": []
}
`;

    try {
        const response = await openai.chat.completions.create({
            model: "gpt-5.1",
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: `Patient ID: ${patientId}\n\nRECORDS:\n${contextText}` }
            ],
            response_format: { type: "json_object" },
            max_completion_tokens: 8192
        });

        const summaryJson = JSON.parse(response.choices[0].message.content || "{}");

        // Save to DB
        await storage.updatePatientSummary(patientId, summaryJson);

        res.json(summaryJson);

    } catch (error) {
        console.error("LLM Generation Error:", error);
        res.status(500).json({ message: "Failed to generate summary" });
    }
  });

  return httpServer;
}
