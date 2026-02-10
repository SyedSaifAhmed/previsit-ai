import { pgTable, text, serial, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// === TABLE DEFINITIONS ===

export const patients = pgTable("patients", {
  id: serial("id").primaryKey(),
  patientId: text("patient_id").notNull().unique(),
  name: text("name").notNull(),
  dateOfBirth: text("date_of_birth"),
  sex: text("sex"),
  ethnicity: text("ethnicity"),
  appointmentTime: text("appointment_time").notNull(),
  visitReason: text("visit_reason").notNull(),
  status: text("status").notNull().default("Not prepped"),
  summary: jsonb("summary").$type<SummaryResponse | null>(),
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

// Predictive Analytics Types
export interface RiskStatement {
  condition: string;
  riskLevel: "low" | "moderate" | "high" | "critical";
  statement: string;
  citations: Citation[];
}

export interface TrendSignal {
  metricLabel: string;
  direction: "improving" | "stable" | "declining";
  summary: string;
  citations: Citation[];
}

export interface PredictiveAnalytics {
  riskStatements: RiskStatement[];
  trendSignals: TrendSignal[];
}

// Demographic Comparison Types
export interface DemographicComparison {
  metricLabel: string;
  patientValue: number;
  unit: string;
  demographicGroup: string;
  referenceRange: string;
  referenceMean: number | null;
  assessment: "below_range" | "within_range" | "above_range" | "at_target" | "above_target" | "below_target";
  interpretation: string;
  citations: Citation[];
}

export interface DemographicAnalytics {
  comparisons: DemographicComparison[];
  summary: string;
}

export interface DashboardResponse {
  patient_id: string;
  clinicalPanels: DashboardClinicalPanel[];
  metrics: DashboardMetric[];
  predictiveAnalytics?: PredictiveAnalytics;
  demographicComparisons?: DemographicAnalytics;
}

// Request types
export type GenerateSummaryRequest = {
  patientId: string;
};

// Response types
export type PatientListResponse = Patient[];
export type RecordListResponse = RecordItem[];
