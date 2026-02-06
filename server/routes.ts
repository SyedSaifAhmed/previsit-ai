import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { db } from "./db";
import { patients, records, chunks } from "@shared/schema";
import { eq } from "drizzle-orm";
import OpenAI from "openai";

// Initialize OpenAI
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// === RAG & SEEDING UTILS ===

// Simple in-memory embedding cache for MVP (real production would use pgvector)
// Map<chunkId, number[]>
const embeddingCache = new Map<string, number[]>();

async function getEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: "text-embedding-3-small",
    input: text,
  });
  return response.data[0].embedding;
}

function cosineSimilarity(vecA: number[], vecB: number[]) {
  let dot = 0.0;
  let normA = 0.0;
  let normB = 0.0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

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
    // Generate embedding
    try {
      const emb = await getEmbedding(doc.fullText);
      embeddingCache.set(chunkId, emb);
    } catch (e) {
      console.error("Embedding failed during seed", e);
    }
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
        try {
            const emb = await getEmbedding(doc.fullText);
            embeddingCache.set(chunkId, emb);
        } catch (e) {
            console.error("Embedding failed during seed", e);
        }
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
            model: "gpt-4o", // High quality for medical summary
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: `Patient ID: ${patientId}\n\nRECORDS:\n${contextText}` }
            ],
            response_format: { type: "json_object" }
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
