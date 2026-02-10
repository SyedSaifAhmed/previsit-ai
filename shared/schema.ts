import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// === TABLE DEFINITIONS ===

export const patients = pgTable("patients", {
  id: serial("id").primaryKey(),
  patientId: text("patient_id").notNull().unique(), // e.g. "PT-101"
  name: text("name").notNull(),
  appointmentTime: text("appointment_time").notNull(), // Keep simple as string for demo
  visitReason: text("visit_reason").notNull(),
  status: text("status").notNull().default("Not prepped"), // 'Ready', 'New updates', 'Not prepped'
  summary: jsonb("summary").$type<SummaryResponse | null>(), // Store generated summary
  dashboard: jsonb("dashboard").$type<DashboardResponse | null>(),
});

export const records = pgTable("records", {
  id: serial("id").primaryKey(),
  sourceId: text("source_id").notNull().unique(), // e.g. "DOC-001"
  patientId: text("patient_id").notNull(), // Foreign key to patient.patientId logically
  title: text("title").notNull(),
  category: text("category").notNull(), // 'Note', 'Lab', 'Medication', 'Imaging'
  date: text("date").notNull(), // YYYY-MM-DD
  fullText: text("full_text").notNull(),
});

// Chunks for RAG
export const chunks = pgTable("chunks", {
  id: serial("id").primaryKey(),
  chunkId: text("chunk_id").notNull().unique(),
  sourceId: text("source_id").notNull(), // Links to record.sourceId
  text: text("text").notNull(),
  // We'll store embeddings in memory for this MVP as requested ("FAISS or lightweight local in-memory embeddings")
  // but if we were using pgvector we'd add a column here.
});


// === SCHEMAS ===

export const insertPatientSchema = createInsertSchema(patients).omit({ id: true });
export const insertRecordSchema = createInsertSchema(records).omit({ id: true });
export const insertChunkSchema = createInsertSchema(chunks).omit({ id: true });

// === TYPES ===

export type Patient = typeof patients.$inferSelect;
export type RecordItem = typeof records.$inferSelect;
export type Chunk = typeof chunks.$inferSelect;

export type InsertPatient = z.infer<typeof insertPatientSchema>;
export type InsertRecord = z.infer<typeof insertRecordSchema>;

// === API CONTRACT TYPES ===

// Summary Structure (Strict JSON output from LLM)
export interface Citation {
  source_id: string;
  chunk_id: string;
  quote: string;
}

export interface SummaryItem {
  claim: string;
  citations: Citation[];
}

export interface SummarySection {
  title: string;
  items: SummaryItem[];
}

export interface SummaryResponse {
  patient_id: string;
  sections: SummarySection[];
  warnings: string[];
}

// Dashboard Types
export interface DashboardClinicalItem {
  text: string;
  citations: Citation[];
}

export interface DashboardClinicalPanel {
  title: string;
  items: DashboardClinicalItem[];
  available: boolean;
}

export interface DashboardMetricDataPoint {
  date: string;
  value: number;
  unit: string;
  source_id: string;
  chunk_id: string;
  quote: string;
}

export interface DashboardMetric {
  label: string;
  unit: string;
  dataPoints: DashboardMetricDataPoint[];
}

export interface DashboardResponse {
  patient_id: string;
  clinicalPanels: DashboardClinicalPanel[];
  metrics: DashboardMetric[];
}

// Request types
export type GenerateSummaryRequest = {
  patientId: string;
};

// Response types
export type PatientListResponse = Patient[];
export type RecordListResponse = RecordItem[];
