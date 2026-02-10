import { db } from "./db";
import {
  patients,
  records,
  chunks,
  type Patient,
  type RecordItem,
  type Chunk,
  type SummaryResponse,
  type DashboardResponse,
  type InsertPatient,
  type InsertRecord
} from "@shared/schema";
import { eq } from "drizzle-orm";

export interface IStorage {
  // Patients
  getPatients(): Promise<Patient[]>;
  getPatient(patientId: string): Promise<Patient | undefined>;
  createPatient(patient: InsertPatient): Promise<Patient>;
  updatePatientSummary(patientId: string, summary: SummaryResponse): Promise<Patient>;
  updatePatientDashboard(patientId: string, dashboard: DashboardResponse): Promise<Patient>;

  // Records
  getRecords(patientId: string): Promise<RecordItem[]>;
  getRecord(sourceId: string): Promise<RecordItem | undefined>;
  createRecord(record: InsertRecord): Promise<RecordItem>;

  // Chunks (for RAG)
  createChunk(chunk: any): Promise<Chunk>;
  getChunksBySourceId(sourceId: string): Promise<Chunk[]>;
  getAllChunks(): Promise<Chunk[]>; // For "local in-memory" search
}

export class DatabaseStorage implements IStorage {
  // Patients
  async getPatients(): Promise<Patient[]> {
    return await db.select().from(patients).orderBy(patients.appointmentTime);
  }

  async getPatient(patientId: string): Promise<Patient | undefined> {
    const [patient] = await db.select().from(patients).where(eq(patients.patientId, patientId));
    return patient;
  }

  async createPatient(patient: InsertPatient): Promise<Patient> {
    const [newPatient] = await db.insert(patients).values(patient).returning();
    return newPatient;
  }

  async updatePatientSummary(patientId: string, summary: SummaryResponse): Promise<Patient> {
    const [updated] = await db.update(patients)
      .set({ summary, status: "Ready" })
      .where(eq(patients.patientId, patientId))
      .returning();
    return updated;
  }

  async updatePatientDashboard(patientId: string, dashboard: DashboardResponse): Promise<Patient> {
    const [updated] = await db.update(patients)
      .set({ dashboard })
      .where(eq(patients.patientId, patientId))
      .returning();
    return updated;
  }

  // Records
  async getRecords(patientId: string): Promise<RecordItem[]> {
    return await db.select().from(records).where(eq(records.patientId, patientId));
  }

  async getRecord(sourceId: string): Promise<RecordItem | undefined> {
    const [record] = await db.select().from(records).where(eq(records.sourceId, sourceId));
    return record;
  }

  async createRecord(record: InsertRecord): Promise<RecordItem> {
    const [newRecord] = await db.insert(records).values(record).returning();
    return newRecord;
  }

  // Chunks
  async createChunk(chunk: any): Promise<Chunk> {
    const [newChunk] = await db.insert(chunks).values(chunk).returning();
    return newChunk;
  }

  async getChunksBySourceId(sourceId: string): Promise<Chunk[]> {
    return await db.select().from(chunks).where(eq(chunks.sourceId, sourceId));
  }

  async getAllChunks(): Promise<Chunk[]> {
    return await db.select().from(chunks);
  }
}

export const storage = new DatabaseStorage();
