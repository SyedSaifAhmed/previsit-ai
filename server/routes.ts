import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { db } from "./db";
import { patients, records, chunks, type DashboardResponse } from "@shared/schema";
import { eq } from "drizzle-orm";
import OpenAI from "openai";
import { getSampleDashboard, getSampleSummary } from "./demo/samples";

// Without an AI key the app serves pre-written sample results and makes no AI calls.
const demoMode = !process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
const SAMPLE_DELAY_MS = 1200; // Long enough for the loading state to be seen

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || "demo-mode",
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

// Seed Data
async function seedDatabase() {
  const existingPatients = await storage.getPatients();
  if (existingPatients.length > 0) return;

  console.log("Seeding database with synthetic patients...");

  const allDocs: Array<{ sourceId: string; patientId: string; title: string; category: string; date: string; fullText: string }> = [];

  // ========== Patient 1: John Doe - 62M Black - Diabetes/Hypertension ==========
  await storage.createPatient({
    patientId: "PT-101",
    name: "John Doe",
    dateOfBirth: "1963-03-15",
    sex: "Male",
    ethnicity: "Black or African American",
    appointmentTime: "09:00 AM",
    visitReason: "Diabetes & Hypertension Follow-up",
    status: "Not prepped",
  });

  allDocs.push(
    { sourceId: "DOC-101-01", patientId: "PT-101", title: "Visit Note - Primary Care", category: "Note", date: "2025-03-10",
      fullText: "Patient: John Doe\nDOB: 1963-03-15 | Sex: Male | Ethnicity: Black\nDate: 2025-03-10\nSubject: Annual Checkup\n\nBP: 152/95. Weight: 210 lbs. BMI: 30.2. HbA1c is 7.8%. Fasting glucose 135 mg/dL. Patient reports poor dietary adherence. LDL: 145 mg/dL. HDL: 38 mg/dL. Creatinine: 1.0 mg/dL. eGFR: 82 mL/min.\nPlan: Start Metformin 500mg BID. Start Lisinopril 10mg daily. Refer to dietitian. Recheck in 3 months." },
    { sourceId: "DOC-101-02", patientId: "PT-101", title: "Lab Panel - June", category: "Lab", date: "2025-06-15",
      fullText: "Patient: John Doe\nDate: 2025-06-15\n\nMetabolic Panel:\nGlucose: 125 mg/dL (High)\nHbA1c: 7.4% (Slightly Improved)\nCreatinine: 1.0 mg/dL\neGFR: 80 mL/min\n\nLipid Panel:\nLDL: 138 mg/dL\nHDL: 39 mg/dL\nTriglycerides: 180 mg/dL\n\nBP at visit: 148/92" },
    { sourceId: "DOC-101-03", patientId: "PT-101", title: "Visit Note - Primary Care", category: "Note", date: "2025-06-15",
      fullText: "Patient: John Doe\nDate: 2025-06-15\nSubject: 3-Month Follow-up\n\nBP: 148/92. Weight: 208 lbs. BMI: 29.9. Patient taking Metformin regularly but still has dietary lapses. HbA1c improved to 7.4%. Lipids still elevated.\nPlan: Increase Metformin to 1000mg BID. Add Atorvastatin 20mg daily. Continue Lisinopril 10mg. Increase to 20mg if BP not improved next visit." },
    { sourceId: "DOC-101-04", patientId: "PT-101", title: "Visit Note - Cardiology Consult", category: "Note", date: "2025-10-01",
      fullText: "Patient: John Doe\nDate: 2025-10-01\nSubject: Cardiology Consult\n\nBP: 140/88. Patient complains of mild shortness of breath on exertion. ECG shows normal sinus rhythm. Will order Stress Test if symptoms persist.\nEcho: LVEF 55% (normal). Mild left ventricular hypertrophy consistent with longstanding hypertension." },
    { sourceId: "DOC-101-05", patientId: "PT-101", title: "Lab Panel - November", category: "Lab", date: "2025-11-12",
      fullText: "Patient: John Doe\nDate: 2025-11-12\n\nMetabolic Panel:\nGlucose: 110 mg/dL (Improved)\nHbA1c: 6.8% (Improved from 7.4%)\nCreatinine: 1.1 mg/dL\neGFR: 78 mL/min\n\nLipid Panel:\nLDL: 118 mg/dL (Improved on statin)\nHDL: 42 mg/dL\nTriglycerides: 155 mg/dL" },
    { sourceId: "DOC-101-06", patientId: "PT-101", title: "Visit Note - November", category: "Note", date: "2025-11-12",
      fullText: "Patient: John Doe\nDate: 2025-11-12\nSubject: Follow-up\n\nBP: 135/85. Weight: 205 lbs. BMI: 29.4. Patient reports better dietary compliance. Walking 20 min daily. HbA1c down to 6.8%. LDL improved to 118 mg/dL on Atorvastatin.\nPlan: Continue current regimen. Increase Lisinopril to 20mg daily for better BP control. Recheck in 3 months." },
    { sourceId: "DOC-101-07", patientId: "PT-101", title: "Medication List", category: "Medication", date: "2025-11-12",
      fullText: "Patient: John Doe\nDate: 2025-11-12\n\nCurrent Medications:\n1. Metformin 1000mg - Twice daily (for Type 2 Diabetes)\n2. Lisinopril 20mg - Once daily (for Hypertension)\n3. Atorvastatin 20mg - Once daily at bedtime (for Hyperlipidemia)\n4. Aspirin 81mg - Once daily" },
    { sourceId: "DOC-101-08", patientId: "PT-101", title: "Chest X-Ray Report", category: "Imaging", date: "2025-10-01",
      fullText: "Patient: John Doe\nDate: 2025-10-01\nStudy: PA and Lateral Chest X-Ray\n\nFindings:\n- Heart size is at the upper limits of normal.\n- Lungs are clear bilaterally. No infiltrates or effusions.\n- No pneumothorax.\n- Mediastinal contours are normal.\n\nImpression: Borderline cardiomegaly. No acute cardiopulmonary disease." }
  );

  // ========== Patient 2: Jane Smith - 45F White - Thyroid ==========
  await storage.createPatient({
    patientId: "PT-102",
    name: "Jane Smith",
    dateOfBirth: "1981-07-22",
    sex: "Female",
    ethnicity: "White",
    appointmentTime: "10:30 AM",
    visitReason: "Fatigue & Weight Gain",
    status: "New updates",
  });

  allDocs.push(
    { sourceId: "DOC-102-01", patientId: "PT-102", title: "Visit Note - Initial", category: "Note", date: "2025-08-15",
      fullText: "Patient: Jane Smith\nDOB: 1981-07-22 | Sex: Female | Ethnicity: White\nDate: 2025-08-15\n\nPatient reports increasing fatigue and weight gain (5 lbs in 2 months). Denies changes in diet. Weight: 158 lbs. BP: 118/72. TSH ordered." },
    { sourceId: "DOC-102-02", patientId: "PT-102", title: "Lab Results - Thyroid", category: "Lab", date: "2025-08-16",
      fullText: "Patient: Jane Smith\nDate: 2025-08-16\n\nTSH: 8.5 uIU/mL (High)\nFree T4: 0.8 ng/dL (Low Normal)\nVitamin D: 22 ng/mL (Low)\n\nInterpretation: Subclinical Hypothyroidism. Vitamin D insufficiency." },
    { sourceId: "DOC-102-03", patientId: "PT-102", title: "Medication List", category: "Medication", date: "2025-09-01",
      fullText: "Patient: Jane Smith\nDate: 2025-09-01\n\nCurrent Medications:\n1. Levothyroxine 50mcg - Once daily on empty stomach (started for subclinical hypothyroidism)\n2. Vitamin D3 2000 IU - Once daily\n3. Calcium Carbonate 600mg - Twice daily" },
    { sourceId: "DOC-102-04", patientId: "PT-102", title: "Follow-up Visit Note", category: "Note", date: "2025-11-10",
      fullText: "Patient: Jane Smith\nDate: 2025-11-10\nSubject: Thyroid Follow-up\n\nWeight: 156 lbs (down 2 lbs). BP: 115/70. Patient reports moderate improvement in energy since starting Levothyroxine. Weight stable. Repeat TSH ordered.\nPlan: Continue current medications. Follow up with lab results." },
    { sourceId: "DOC-102-05", patientId: "PT-102", title: "Lab Results - Follow-up", category: "Lab", date: "2025-11-11",
      fullText: "Patient: Jane Smith\nDate: 2025-11-11\n\nTSH: 4.2 uIU/mL (Improved from 8.5)\nFree T4: 1.1 ng/dL (Normal)\nVitamin D: 35 ng/mL (Normal, improved from 22)\n\nCBC within normal limits." }
  );

  // ========== Patient 3: Robert Martinez - 55M Hispanic - Post-Surgical ==========
  await storage.createPatient({
    patientId: "PT-103",
    name: "Robert Martinez",
    dateOfBirth: "1970-11-03",
    sex: "Male",
    ethnicity: "Hispanic or Latino",
    appointmentTime: "02:00 PM",
    visitReason: "Post-Surgical Follow-up (Knee)",
    status: "Not prepped",
  });

  allDocs.push(
    { sourceId: "DOC-103-01", patientId: "PT-103", title: "Surgical Report - Right Knee Arthroscopy", category: "Note", date: "2025-10-20",
      fullText: "Patient: Robert Martinez\nDOB: 1970-11-03 | Sex: Male | Ethnicity: Hispanic\nDate: 2025-10-20\nProcedure: Right Knee Arthroscopy with Partial Meniscectomy\n\nFindings: Medial meniscus tear, Grade II chondromalacia of medial femoral condyle.\nProcedure: Partial meniscectomy performed without complications. No ligament damage observed.\nEstimated blood loss: Minimal.\nDisposition: Discharged same day in stable condition." },
    { sourceId: "DOC-103-02", patientId: "PT-103", title: "Post-Op Visit Note", category: "Note", date: "2025-11-03",
      fullText: "Patient: Robert Martinez\nDate: 2025-11-03\nSubject: 2-week Post-Op Follow-up\n\nBP: 128/78. Weight: 185 lbs. Incision healing well, no signs of infection. Mild swelling remains. Patient reports pain level 3/10 (down from 7/10 post-op). ROM: 0-110 degrees flexion. Started physical therapy. Ibuprofen 600mg TID for pain management." },
    { sourceId: "DOC-103-03", patientId: "PT-103", title: "Imaging - Right Knee MRI (Pre-Op)", category: "Imaging", date: "2025-10-05",
      fullText: "Patient: Robert Martinez\nDate: 2025-10-05\nStudy: MRI Right Knee without contrast\n\nFindings:\n- Complex tear of the posterior horn of the medial meniscus.\n- Small joint effusion.\n- ACL and PCL intact.\n- No bone marrow edema.\n\nImpression: Medial meniscus tear requiring surgical evaluation." },
    { sourceId: "DOC-103-04", patientId: "PT-103", title: "Medication List", category: "Medication", date: "2025-11-03",
      fullText: "Patient: Robert Martinez\nDate: 2025-11-03\n\nCurrent Medications:\n1. Ibuprofen 600mg - Three times daily with food (for post-surgical pain)\n2. Acetaminophen 500mg - As needed for breakthrough pain\n3. Lisinopril 10mg - Once daily (for hypertension)\n4. Aspirin 81mg - Once daily" },
    { sourceId: "DOC-103-05", patientId: "PT-103", title: "Lab Panel - Pre-Op", category: "Lab", date: "2025-10-10",
      fullText: "Patient: Robert Martinez\nDate: 2025-10-10\n\nPre-Operative Labs:\nHemoglobin: 14.2 g/dL (Normal)\nHematocrit: 42% (Normal)\nPlatelet Count: 250,000/uL (Normal)\nPT/INR: 1.0 (Normal)\nCreatinine: 0.9 mg/dL\neGFR: 92 mL/min\nGlucose: 95 mg/dL (Normal)\nBP: 132/80" }
  );

  // ========== Patient 4: Margaret Chen - 71F Asian - CHF (Serious) ==========
  await storage.createPatient({
    patientId: "PT-104",
    name: "Margaret Chen",
    dateOfBirth: "1954-09-12",
    sex: "Female",
    ethnicity: "Asian",
    appointmentTime: "11:00 AM",
    visitReason: "Heart Failure Management",
    status: "Not prepped",
  });

  allDocs.push(
    { sourceId: "DOC-104-01", patientId: "PT-104", title: "Cardiology Note - Initial Diagnosis", category: "Note", date: "2025-01-20",
      fullText: "Patient: Margaret Chen\nDOB: 1954-09-12 | Sex: Female | Ethnicity: Asian\nDate: 2025-01-20\nSubject: Heart Failure Evaluation\n\nPresenting complaint: Progressive dyspnea on exertion over 3 months, orthopnea, and bilateral lower extremity edema.\nBP: 108/68. HR: 92 bpm. Weight: 145 lbs. O2 Sat: 93% on room air.\nExam: JVP elevated, bilateral crackles at lung bases, 2+ pitting edema bilaterally.\nEcho: LVEF 30% (severely reduced). Moderate mitral regurgitation. Dilated left ventricle.\nBNP: 1850 pg/mL (markedly elevated).\nDiagnosis: Heart Failure with Reduced Ejection Fraction (HFrEF), NYHA Class III.\nPrognosis: Based on current LVEF of 30%, NYHA Class III status, and elevated BNP, the estimated 5-year survival rate is approximately 50%. Risk of hospitalization within 1 year is elevated.\nPlan: Start Carvedilol 3.125mg BID, Furosemide 40mg daily, Sacubitril/Valsartan 24/26mg BID. Salt restriction <2g/day. Daily weight monitoring." },
    { sourceId: "DOC-104-02", patientId: "PT-104", title: "Lab Panel - January", category: "Lab", date: "2025-01-20",
      fullText: "Patient: Margaret Chen\nDate: 2025-01-20\n\nBNP: 1850 pg/mL (Markedly Elevated)\nSodium: 136 mEq/L (Low Normal)\nPotassium: 4.8 mEq/L\nCreatinine: 1.3 mg/dL\neGFR: 45 mL/min (Stage 3a CKD)\nHemoglobin: 11.2 g/dL (Low)\nAlbumin: 3.2 g/dL (Low)\nTroponin I: 0.04 ng/mL (Normal)" },
    { sourceId: "DOC-104-03", patientId: "PT-104", title: "Cardiology Follow-up", category: "Note", date: "2025-04-15",
      fullText: "Patient: Margaret Chen\nDate: 2025-04-15\nSubject: 3-Month Heart Failure Follow-up\n\nBP: 112/70. HR: 78 bpm. Weight: 140 lbs (5 lbs down from baseline). O2 Sat: 95% on room air.\nPatient reports improved exercise tolerance. Can now walk 1 block without stopping. Edema improved to trace bilateral.\nCarvedilol titrated to 12.5mg BID. Sacubitril/Valsartan titrated to 49/51mg BID.\nRepeat Echo: LVEF 35% (improved from 30%). Mild mitral regurgitation (improved from moderate).\nBNP: 980 pg/mL (improved from 1850).\nAssessment: Improving HFrEF on goal-directed medical therapy. Continue current plan.\nPrognosis: With improvement in LVEF from 30% to 35% and BNP reduction, overall trajectory is favorable. Updated estimated 5-year survival improves to approximately 55-60%." },
    { sourceId: "DOC-104-04", patientId: "PT-104", title: "Lab Panel - April", category: "Lab", date: "2025-04-15",
      fullText: "Patient: Margaret Chen\nDate: 2025-04-15\n\nBNP: 980 pg/mL (Improved from 1850)\nSodium: 138 mEq/L (Normal)\nPotassium: 4.5 mEq/L\nCreatinine: 1.4 mg/dL\neGFR: 42 mL/min\nHemoglobin: 11.5 g/dL (Slightly Low)\nAlbumin: 3.4 g/dL" },
    { sourceId: "DOC-104-05", patientId: "PT-104", title: "Cardiology Follow-up - August", category: "Note", date: "2025-08-10",
      fullText: "Patient: Margaret Chen\nDate: 2025-08-10\nSubject: 6-Month Heart Failure Follow-up\n\nBP: 115/72. HR: 72 bpm. Weight: 138 lbs. O2 Sat: 96% on room air.\nContinued improvement. Walking 2-3 blocks comfortably. No orthopnea. Trace edema.\nRepeat Echo: LVEF 40% (improved from 35%). Mild mitral regurgitation stable.\nBNP: 620 pg/mL (continued improvement).\nNYHA Class: Improved to Class II.\nPlan: Continue current medications. Add Spironolactone 25mg daily. CRT/ICD evaluation if EF does not continue to improve.\nPrognosis: With LVEF improvement to 40% and NYHA Class II, estimated 5-year survival rate now approximately 65%." },
    { sourceId: "DOC-104-06", patientId: "PT-104", title: "Lab Panel - August", category: "Lab", date: "2025-08-10",
      fullText: "Patient: Margaret Chen\nDate: 2025-08-10\n\nBNP: 620 pg/mL (Continued Improvement)\nSodium: 139 mEq/L\nPotassium: 4.6 mEq/L\nCreatinine: 1.5 mg/dL\neGFR: 39 mL/min (slight decline)\nHemoglobin: 11.8 g/dL\nAlbumin: 3.5 g/dL\nFerritin: 45 ng/mL (Low)" },
    { sourceId: "DOC-104-07", patientId: "PT-104", title: "Lab Panel - November", category: "Lab", date: "2025-11-15",
      fullText: "Patient: Margaret Chen\nDate: 2025-11-15\n\nBNP: 480 pg/mL (Continued Improvement)\nSodium: 140 mEq/L\nPotassium: 4.4 mEq/L\nCreatinine: 1.5 mg/dL\neGFR: 38 mL/min\nHemoglobin: 12.0 g/dL (Improved)\nAlbumin: 3.6 g/dL\nFerritin: 85 ng/mL (Improved after IV iron)" },
    { sourceId: "DOC-104-08", patientId: "PT-104", title: "Medication List", category: "Medication", date: "2025-11-15",
      fullText: "Patient: Margaret Chen\nDate: 2025-11-15\n\nCurrent Medications:\n1. Carvedilol 12.5mg - Twice daily (for heart failure)\n2. Sacubitril/Valsartan 49/51mg - Twice daily (for heart failure)\n3. Furosemide 40mg - Once daily (diuretic)\n4. Spironolactone 25mg - Once daily (for heart failure)\n5. Aspirin 81mg - Once daily\n6. Iron sucrose IV - Monthly infusion (for iron deficiency anemia)" }
  );

  // ========== Patient 5: William Thompson - 68M White - Stage III Lung Cancer ==========
  await storage.createPatient({
    patientId: "PT-105",
    name: "William Thompson",
    dateOfBirth: "1957-05-28",
    sex: "Male",
    ethnicity: "White",
    appointmentTime: "01:00 PM",
    visitReason: "Oncology Follow-up - Lung Cancer",
    status: "Not prepped",
  });

  allDocs.push(
    { sourceId: "DOC-105-01", patientId: "PT-105", title: "Oncology Note - Diagnosis", category: "Note", date: "2025-02-10",
      fullText: "Patient: William Thompson\nDOB: 1957-05-28 | Sex: Male | Ethnicity: White\nDate: 2025-02-10\nSubject: New Lung Cancer Diagnosis\n\nPresenting complaint: Persistent cough for 3 months, hemoptysis, unintentional weight loss of 15 lbs.\nWeight: 175 lbs. BP: 138/82. O2 Sat: 94% on room air.\nCT Chest: 4.5 cm right upper lobe mass with mediastinal lymphadenopathy.\nBiopsy: Non-small cell lung cancer (NSCLC), adenocarcinoma. PD-L1 expression 60%.\nStaging: Stage IIIA (T2aN2M0).\nPerformance Status: ECOG 1.\nPrognosis: Stage IIIA NSCLC has a documented 5-year survival rate of approximately 36% per AJCC 8th edition staging. With PD-L1 >50%, patient is eligible for pembrolizumab-based therapy which may improve outcomes.\nPlan: Concurrent chemoradiation with Carboplatin/Paclitaxel followed by Durvalumab consolidation. PET scan for complete staging." },
    { sourceId: "DOC-105-02", patientId: "PT-105", title: "Lab Panel - Pre-Treatment", category: "Lab", date: "2025-02-12",
      fullText: "Patient: William Thompson\nDate: 2025-02-12\n\nCBC:\nWBC: 9.2 K/uL (Normal)\nHemoglobin: 13.5 g/dL\nPlatelet: 285,000/uL\n\nMetabolic Panel:\nCreatinine: 1.0 mg/dL\neGFR: 78 mL/min\nAlbumin: 3.8 g/dL\nLDH: 280 U/L (Elevated)\n\nTumor Markers:\nCEA: 12.5 ng/mL (Elevated)\n\nBP: 135/80. Weight: 175 lbs." },
    { sourceId: "DOC-105-03", patientId: "PT-105", title: "Oncology Follow-up - Mid Treatment", category: "Note", date: "2025-05-20",
      fullText: "Patient: William Thompson\nDate: 2025-05-20\nSubject: Mid-Treatment Assessment (After 3 cycles chemoradiation)\n\nWeight: 168 lbs (7 lbs loss since diagnosis). BP: 130/78. O2 Sat: 95%.\nPatient reports fatigue, mild nausea managed with ondansetron, grade 1 radiation esophagitis.\nRepeat CT Chest: Partial response - tumor reduced to 3.0 cm (from 4.5 cm). Mediastinal lymph nodes decreased in size.\nAssessment: Partial response to chemoradiation. ECOG Performance Status: 1.\nPlan: Complete 2 more cycles of chemoradiation. Begin Durvalumab consolidation after completion.\nCEA: 8.2 ng/mL (decreased from 12.5)." },
    { sourceId: "DOC-105-04", patientId: "PT-105", title: "Lab Panel - Mid Treatment", category: "Lab", date: "2025-05-20",
      fullText: "Patient: William Thompson\nDate: 2025-05-20\n\nCBC:\nWBC: 6.8 K/uL\nHemoglobin: 12.1 g/dL (Decreased)\nPlatelet: 195,000/uL\n\nMetabolic Panel:\nCreatinine: 1.1 mg/dL\neGFR: 72 mL/min\nAlbumin: 3.5 g/dL\nLDH: 220 U/L (Improved from 280)\n\nTumor Markers:\nCEA: 8.2 ng/mL (Improved from 12.5)\n\nWeight: 168 lbs." },
    { sourceId: "DOC-105-05", patientId: "PT-105", title: "Oncology Follow-up - Post Treatment", category: "Note", date: "2025-09-15",
      fullText: "Patient: William Thompson\nDate: 2025-09-15\nSubject: Post-Treatment Restaging\n\nWeight: 165 lbs. BP: 132/76. O2 Sat: 96%.\nCompleted chemoradiation and 3 cycles of Durvalumab consolidation.\nPET/CT: Near-complete metabolic response. Residual 1.8 cm nodule right upper lobe with minimal FDG uptake (SUVmax 2.1, down from 12.5). No distant metastases.\nCEA: 4.5 ng/mL (near normal).\nAssessment: Near-complete response. Continue Durvalumab consolidation for total of 12 months.\nECOG: 1. Prognosis updated: Given near-complete response to treatment, adjusted 3-year disease-free survival estimated at approximately 45-50%.\nPlan: Continue Durvalumab every 2 weeks. Surveillance CT every 3 months. Pulmonary rehabilitation referral." },
    { sourceId: "DOC-105-06", patientId: "PT-105", title: "Lab Panel - September", category: "Lab", date: "2025-09-15",
      fullText: "Patient: William Thompson\nDate: 2025-09-15\n\nCBC:\nWBC: 7.5 K/uL\nHemoglobin: 12.8 g/dL (Recovering)\nPlatelet: 230,000/uL\n\nMetabolic Panel:\nCreatinine: 1.0 mg/dL\neGFR: 76 mL/min\nAlbumin: 3.6 g/dL\nLDH: 195 U/L (Normal)\n\nTumor Markers:\nCEA: 4.5 ng/mL (Near Normal)\n\nWeight: 165 lbs." },
    { sourceId: "DOC-105-07", patientId: "PT-105", title: "Imaging - PET/CT Restaging", category: "Imaging", date: "2025-09-15",
      fullText: "Patient: William Thompson\nDate: 2025-09-15\nStudy: PET/CT Whole Body Restaging\n\nFindings:\n- Residual 1.8 cm nodule in the right upper lobe with minimal FDG uptake (SUVmax 2.1, previously 12.5).\n- Previously enlarged mediastinal lymph nodes have resolved.\n- No new FDG-avid lesions.\n- No evidence of distant metastatic disease.\n- Mild post-radiation changes in the right lung.\n\nImpression: Near-complete metabolic response to treatment. Residual nodule likely represents post-treatment changes versus minimal residual disease." },
    { sourceId: "DOC-105-08", patientId: "PT-105", title: "Medication List", category: "Medication", date: "2025-09-15",
      fullText: "Patient: William Thompson\nDate: 2025-09-15\n\nCurrent Medications:\n1. Durvalumab 10mg/kg - IV every 2 weeks (immunotherapy consolidation)\n2. Ondansetron 8mg - As needed for nausea\n3. Dexamethasone 4mg - As needed for immune-related side effects\n4. Lisinopril 10mg - Once daily (for hypertension)\n5. Omeprazole 20mg - Once daily (for radiation esophagitis)\n6. Multivitamin - Once daily" }
  );

  // ========== Patient 6: Aisha Patel - 38F South Asian - CKD Stage 3 ==========
  await storage.createPatient({
    patientId: "PT-106",
    name: "Aisha Patel",
    dateOfBirth: "1987-12-05",
    sex: "Female",
    ethnicity: "Asian - South Asian",
    appointmentTime: "03:30 PM",
    visitReason: "CKD & Diabetes Management",
    status: "Not prepped",
  });

  allDocs.push(
    { sourceId: "DOC-106-01", patientId: "PT-106", title: "Nephrology Consult", category: "Note", date: "2025-01-15",
      fullText: "Patient: Aisha Patel\nDOB: 1987-12-05 | Sex: Female | Ethnicity: South Asian\nDate: 2025-01-15\nSubject: Nephrology Consult for CKD\n\nReferred for declining kidney function in setting of Type 2 Diabetes diagnosed 8 years ago.\nBP: 142/88. Weight: 155 lbs. BMI: 26.8.\nCreatinine: 1.6 mg/dL. eGFR: 42 mL/min (Stage 3b CKD). Urine albumin-to-creatinine ratio (UACR): 180 mg/g (moderately elevated).\nHbA1c: 8.2%. Fasting glucose: 165 mg/dL.\nDiagnosis: Diabetic nephropathy, CKD Stage 3b. Type 2 Diabetes with suboptimal control.\nPlan: Start Dapagliflozin 10mg daily (renoprotective SGLT2 inhibitor). Optimize diabetes control. Target BP <130/80. Start Losartan 50mg daily. Recheck in 3 months." },
    { sourceId: "DOC-106-02", patientId: "PT-106", title: "Lab Panel - January", category: "Lab", date: "2025-01-15",
      fullText: "Patient: Aisha Patel\nDate: 2025-01-15\n\nRenal Panel:\nCreatinine: 1.6 mg/dL\neGFR: 42 mL/min (Stage 3b CKD)\nBUN: 28 mg/dL\nUACR: 180 mg/g (Moderately Elevated)\n\nMetabolic:\nGlucose: 165 mg/dL (High)\nHbA1c: 8.2%\nPotassium: 4.9 mEq/L\nPhosphorus: 4.2 mg/dL\nCalcium: 9.0 mg/dL\n\nBP: 142/88. Weight: 155 lbs." },
    { sourceId: "DOC-106-03", patientId: "PT-106", title: "Follow-up - April", category: "Note", date: "2025-04-20",
      fullText: "Patient: Aisha Patel\nDate: 2025-04-20\nSubject: 3-Month Nephrology Follow-up\n\nBP: 135/82. Weight: 152 lbs. Patient tolerating Dapagliflozin well. Mild polyuria initially, now resolved.\nCreatinine: 1.5 mg/dL. eGFR: 44 mL/min (slightly improved). UACR: 140 mg/g (improved from 180).\nHbA1c: 7.6% (improved from 8.2%). Glucose: 140 mg/dL.\nAssessment: Positive trajectory. eGFR stabilized, proteinuria improving. Diabetes control improving.\nPlan: Continue current regimen. Increase Losartan to 100mg daily. Add Metformin 500mg BID (safe with eGFR >30). Recheck in 3 months." },
    { sourceId: "DOC-106-04", patientId: "PT-106", title: "Lab Panel - April", category: "Lab", date: "2025-04-20",
      fullText: "Patient: Aisha Patel\nDate: 2025-04-20\n\nRenal Panel:\nCreatinine: 1.5 mg/dL (Improved)\neGFR: 44 mL/min (Improved from 42)\nBUN: 25 mg/dL\nUACR: 140 mg/g (Improved from 180)\n\nMetabolic:\nGlucose: 140 mg/dL\nHbA1c: 7.6% (Improved from 8.2%)\nPotassium: 4.7 mEq/L\nPhosphorus: 4.0 mg/dL\nCalcium: 9.1 mg/dL\n\nWeight: 152 lbs." },
    { sourceId: "DOC-106-05", patientId: "PT-106", title: "Follow-up - August", category: "Note", date: "2025-08-18",
      fullText: "Patient: Aisha Patel\nDate: 2025-08-18\nSubject: 6-Month Nephrology Follow-up\n\nBP: 128/76. Weight: 150 lbs.\nCreatinine: 1.4 mg/dL. eGFR: 47 mL/min (continued improvement). UACR: 95 mg/g (significant improvement from 180).\nHbA1c: 7.1% (continued improvement).\nAssessment: Excellent response to SGLT2 inhibitor. CKD stable. Diabetic nephropathy improving.\nPlan: Continue all medications. Maintain BP target. Dietary counseling for protein and sodium restriction. Recheck in 4 months.\nPrognosis: With current trajectory and response to Dapagliflozin, risk of progression to dialysis within 5 years estimated at less than 10%." },
    { sourceId: "DOC-106-06", patientId: "PT-106", title: "Lab Panel - August", category: "Lab", date: "2025-08-18",
      fullText: "Patient: Aisha Patel\nDate: 2025-08-18\n\nRenal Panel:\nCreatinine: 1.4 mg/dL (Improved)\neGFR: 47 mL/min (Improved from 44)\nBUN: 22 mg/dL\nUACR: 95 mg/g (Significantly Improved from 140)\n\nMetabolic:\nGlucose: 125 mg/dL\nHbA1c: 7.1% (Improved from 7.6%)\nPotassium: 4.5 mEq/L\nPhosphorus: 3.8 mg/dL\nCalcium: 9.2 mg/dL\n\nWeight: 150 lbs. BP: 128/76." },
    { sourceId: "DOC-106-07", patientId: "PT-106", title: "Medication List", category: "Medication", date: "2025-08-18",
      fullText: "Patient: Aisha Patel\nDate: 2025-08-18\n\nCurrent Medications:\n1. Dapagliflozin 10mg - Once daily (SGLT2 inhibitor for CKD/diabetes)\n2. Losartan 100mg - Once daily (for CKD/hypertension)\n3. Metformin 500mg - Twice daily (for Type 2 Diabetes)\n4. Amlodipine 5mg - Once daily (for hypertension)\n5. Vitamin D3 1000 IU - Once daily\n6. Ferrous sulfate 325mg - Once daily (for mild anemia)" }
  );

  // ========== Patient 7: James Washington - 74M Black - COPD + CHF ==========
  await storage.createPatient({
    patientId: "PT-107",
    name: "James Washington",
    dateOfBirth: "1951-08-19",
    sex: "Male",
    ethnicity: "Black or African American",
    appointmentTime: "04:00 PM",
    visitReason: "COPD Exacerbation Follow-up",
    status: "Not prepped",
  });

  allDocs.push(
    { sourceId: "DOC-107-01", patientId: "PT-107", title: "Pulmonology Note - Baseline", category: "Note", date: "2025-02-05",
      fullText: "Patient: James Washington\nDOB: 1951-08-19 | Sex: Male | Ethnicity: Black\nDate: 2025-02-05\nSubject: COPD Evaluation\n\nHistory: 40 pack-year smoking history, quit 5 years ago. Progressive dyspnea over 2 years. Also has known heart failure (LVEF 45% on last echo 2024).\nBP: 135/78. HR: 88 bpm. Weight: 195 lbs. O2 Sat: 91% on room air.\nPulmonary Function Tests:\nFEV1: 1.45 L (48% predicted) - Severe obstruction\nFEV1/FVC: 0.58\nDLCO: 55% predicted\n\nSpirometry Classification: GOLD Stage III (Severe COPD).\nBNP: 350 pg/mL (mildly elevated).\nDiagnosis: Severe COPD (GOLD III) with concurrent HFpEF.\nPrognosis: BODE Index score of 5 (out of 10). Estimated 4-year mortality approximately 30-40% based on BODE score. Combined cardiopulmonary disease increases risk.\nPlan: Start Tiotropium 18mcg inhaler daily. Continue Albuterol PRN. Pulmonary rehabilitation referral. Annual influenza and pneumococcal vaccination." },
    { sourceId: "DOC-107-02", patientId: "PT-107", title: "Lab Panel - February", category: "Lab", date: "2025-02-05",
      fullText: "Patient: James Washington\nDate: 2025-02-05\n\nABG (Room Air):\npH: 7.38\npCO2: 46 mmHg (Slightly Elevated)\npO2: 68 mmHg (Low)\nO2 Sat: 91%\n\nCBC:\nWBC: 8.5 K/uL\nHemoglobin: 15.8 g/dL (Slightly High - polycythemia)\nHematocrit: 47%\n\nBNP: 350 pg/mL (Mildly Elevated)\nCreatinine: 1.2 mg/dL\neGFR: 62 mL/min\n\nWeight: 195 lbs. BP: 135/78." },
    { sourceId: "DOC-107-03", patientId: "PT-107", title: "ER Visit - COPD Exacerbation", category: "Note", date: "2025-06-12",
      fullText: "Patient: James Washington\nDate: 2025-06-12\nSubject: Emergency Department - Acute COPD Exacerbation\n\nPresenting: Acute worsening of dyspnea over 2 days, increased sputum production (purulent), fever 100.8F.\nBP: 145/85. HR: 105 bpm. RR: 24. O2 Sat: 85% on room air, improved to 92% on 3L nasal cannula.\nChest X-Ray: Hyperinflated lungs, no pneumonia. No pulmonary edema.\nABG on 3L O2: pH 7.35, pCO2 52 mmHg, pO2 72 mmHg.\nWeight: 192 lbs.\nTreatment: IV methylprednisolone 125mg, nebulized albuterol/ipratropium, Azithromycin 500mg.\nDisposition: Admitted for 48 hours. Discharged on Prednisone taper and Azithromycin course.\nFEV1 (post-bronchodilator during admission): 1.20 L (40% predicted) - declined from 48%." },
    { sourceId: "DOC-107-04", patientId: "PT-107", title: "Pulmonology Follow-up - Post Exacerbation", category: "Note", date: "2025-07-10",
      fullText: "Patient: James Washington\nDate: 2025-07-10\nSubject: Post-Exacerbation Follow-up\n\nBP: 130/75. HR: 82 bpm. Weight: 190 lbs. O2 Sat: 92% on room air.\nPatient recovered from exacerbation. Completed Prednisone taper and antibiotics.\nFEV1: 1.35 L (45% predicted) - partially recovered but below previous baseline of 48%.\nBNP: 420 pg/mL (slightly increased from baseline of 350).\nAssessment: COPD with incomplete recovery post-exacerbation. Each exacerbation carries risk of permanent lung function decline. BNP slightly elevated - monitor for CHF progression.\nPlan: Add Fluticasone/Salmeterol 250/50 inhaler BID. Continue Tiotropium. Home O2 evaluation if sats drop below 88%. Updated BODE Index: 6 (worsened from 5).\nPrognosis: With BODE score now 6 and history of exacerbation, estimated 4-year mortality approximately 40-50%." },
    { sourceId: "DOC-107-05", patientId: "PT-107", title: "Lab Panel - October", category: "Lab", date: "2025-10-20",
      fullText: "Patient: James Washington\nDate: 2025-10-20\n\nPulmonary Function:\nFEV1: 1.38 L (46% predicted) - Slightly improved from post-exacerbation\nFEV1/FVC: 0.56\n\nABG (Room Air):\npH: 7.37\npCO2: 48 mmHg\npO2: 66 mmHg\nO2 Sat: 90%\n\nBNP: 480 pg/mL (Rising)\nHemoglobin: 16.0 g/dL\nCreatinine: 1.3 mg/dL\neGFR: 58 mL/min\n\nWeight: 188 lbs. BP: 132/76." },
    { sourceId: "DOC-107-06", patientId: "PT-107", title: "Medication List", category: "Medication", date: "2025-10-20",
      fullText: "Patient: James Washington\nDate: 2025-10-20\n\nCurrent Medications:\n1. Tiotropium 18mcg - Once daily inhaler (for COPD)\n2. Fluticasone/Salmeterol 250/50mcg - BID inhaler (for COPD)\n3. Albuterol HFA - As needed rescue inhaler\n4. Carvedilol 6.25mg - Twice daily (for heart failure)\n5. Furosemide 20mg - Once daily (for mild fluid retention)\n6. Lisinopril 10mg - Once daily (for hypertension)\n7. Atorvastatin 20mg - Once daily\n8. Aspirin 81mg - Once daily" }
  );

  // ========== Patient 8: Elena Rodriguez - 52F Hispanic - Type 1 Diabetes ==========
  await storage.createPatient({
    patientId: "PT-108",
    name: "Elena Rodriguez",
    dateOfBirth: "1973-04-17",
    sex: "Female",
    ethnicity: "Hispanic or Latino",
    appointmentTime: "08:30 AM",
    visitReason: "Type 1 Diabetes - Pump Management",
    status: "Not prepped",
  });

  allDocs.push(
    { sourceId: "DOC-108-01", patientId: "PT-108", title: "Endocrinology Note - January", category: "Note", date: "2025-01-10",
      fullText: "Patient: Elena Rodriguez\nDOB: 1973-04-17 | Sex: Female | Ethnicity: Hispanic\nDate: 2025-01-10\nSubject: Type 1 Diabetes Management\n\nT1D diagnosed at age 14. On insulin pump therapy (Tandem t:slim X2) with Dexcom G7 CGM.\nBP: 120/75. Weight: 140 lbs. BMI: 24.1.\nHbA1c: 7.9%. Time in Range (70-180 mg/dL): 52%. Time below range (<70): 8% - significant hypoglycemia concern.\nFasting glucose: 155 mg/dL.\nMicroalbumin/Cr ratio: 25 mg/g (Normal). Annual eye exam: Mild non-proliferative diabetic retinopathy.\nAssessment: Suboptimal glycemic control with too much variability. Hypoglycemia frequency too high.\nPlan: Adjust pump basal rates. Enable Control-IQ technology. Set glucose target to 110 mg/dL. Review carb counting. Recheck in 3 months." },
    { sourceId: "DOC-108-02", patientId: "PT-108", title: "Lab Panel - January", category: "Lab", date: "2025-01-10",
      fullText: "Patient: Elena Rodriguez\nDate: 2025-01-10\n\nHbA1c: 7.9%\nFasting Glucose: 155 mg/dL\nC-Peptide: <0.1 ng/mL (Consistent with T1D)\n\nRenal:\nCreatinine: 0.8 mg/dL\neGFR: 98 mL/min\nMicroalbumin/Cr: 25 mg/g (Normal)\n\nLipids:\nTotal Cholesterol: 195 mg/dL\nLDL: 110 mg/dL\nHDL: 62 mg/dL\nTriglycerides: 115 mg/dL\n\nTSH: 2.5 uIU/mL (Normal)\nWeight: 140 lbs. BP: 120/75." },
    { sourceId: "DOC-108-03", patientId: "PT-108", title: "Endocrinology Follow-up - April", category: "Note", date: "2025-04-15",
      fullText: "Patient: Elena Rodriguez\nDate: 2025-04-15\nSubject: 3-Month Diabetes Follow-up\n\nBP: 118/72. Weight: 139 lbs.\nHbA1c: 7.3% (Improved from 7.9%). Time in Range: 62% (improved from 52%). Time below range: 4% (improved from 8%).\nPatient reports fewer hypoglycemic episodes since Control-IQ activated. Better overnight glucose control.\nCGM average glucose: 165 mg/dL (improved from 185 mg/dL).\nAssessment: Significant improvement in glycemic variability and hypoglycemia. Continue optimization.\nPlan: Fine-tune insulin-to-carb ratios. Target TIR >70%. Recheck in 3 months." },
    { sourceId: "DOC-108-04", patientId: "PT-108", title: "Lab Panel - April", category: "Lab", date: "2025-04-15",
      fullText: "Patient: Elena Rodriguez\nDate: 2025-04-15\n\nHbA1c: 7.3% (Improved from 7.9%)\nFasting Glucose: 138 mg/dL\n\nRenal:\nCreatinine: 0.8 mg/dL\neGFR: 99 mL/min\nMicroalbumin/Cr: 22 mg/g (Normal)\n\nWeight: 139 lbs. BP: 118/72." },
    { sourceId: "DOC-108-05", patientId: "PT-108", title: "Endocrinology Follow-up - August", category: "Note", date: "2025-08-10",
      fullText: "Patient: Elena Rodriguez\nDate: 2025-08-10\nSubject: 6-Month Diabetes Follow-up\n\nBP: 116/70. Weight: 138 lbs.\nHbA1c: 6.9% (Improved from 7.3%). Time in Range: 72% (improved from 62%). Time below range: 3%.\nCGM average glucose: 150 mg/dL.\nExcellent progress. No hypoglycemic emergencies. Annual eye exam: Stable mild NPDR, no progression.\nAssessment: Near-target glycemic control. Excellent CGM metrics.\nPlan: Continue current insulin pump settings. Annual comprehensive labs. Ophthalmology follow-up in 6 months." },
    { sourceId: "DOC-108-06", patientId: "PT-108", title: "Lab Panel - August", category: "Lab", date: "2025-08-10",
      fullText: "Patient: Elena Rodriguez\nDate: 2025-08-10\n\nHbA1c: 6.9% (Improved from 7.3%)\nFasting Glucose: 125 mg/dL\n\nRenal:\nCreatinine: 0.8 mg/dL\neGFR: 100 mL/min\nMicroalbumin/Cr: 20 mg/g (Normal)\n\nLipids:\nTotal Cholesterol: 188 mg/dL\nLDL: 105 mg/dL\nHDL: 65 mg/dL\nTriglycerides: 90 mg/dL\n\nTSH: 2.8 uIU/mL (Normal)\nWeight: 138 lbs. BP: 116/70." },
    { sourceId: "DOC-108-07", patientId: "PT-108", title: "Medication List", category: "Medication", date: "2025-08-10",
      fullText: "Patient: Elena Rodriguez\nDate: 2025-08-10\n\nCurrent Medications:\n1. Insulin Lispro (via Tandem t:slim X2 pump) - Variable basal and bolus dosing\n2. Total Daily Dose (TDD) approximately 32 units/day\n3. Lisinopril 5mg - Once daily (renoprotective)\n4. Atorvastatin 10mg - Once daily (for LDL management)\n5. Dexcom G7 CGM - Continuous glucose monitoring" }
  );

  // Save all docs and create chunks
  for (const doc of allDocs) {
    await storage.createRecord(doc);
    const chunkId = `CHK-${doc.sourceId}-01`;
    await storage.createChunk({
      chunkId: chunkId,
      sourceId: doc.sourceId,
      text: doc.fullText
    });
  }

  console.log(`Seeding complete. Created 8 patients with ${allDocs.length} records.`);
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
    const patient = await storage.getPatient(String(req.params.id));
    if (!patient) return res.status(404).json({ message: "Patient not found" });
    res.json(patient);
  });

  app.get(api.patients.records.path, async (req, res) => {
    const records = await storage.getRecords(String(req.params.id));
    res.json(records);
  });

  app.get(api.records.get.path, async (req, res) => {
    const record = await storage.getRecord(String(req.params.id));
    if (!record) return res.status(404).json({ message: "Record not found" });
    res.json(record);
  });

  // Dashboard GET - return cached dashboard
  app.get(api.dashboard.get.path, async (req, res) => {
    const patient = await storage.getPatient(String(req.params.id));
    if (!patient) return res.status(404).json({ message: "Patient not found" });
    if (!patient.dashboard) return res.status(404).json({ message: "Dashboard not yet generated" });
    res.json(patient.dashboard);
  });

  // Dashboard POST - generate dashboard via LLM
  app.post(api.dashboard.generate.path, async (req, res) => {
    const patientId = String(req.params.id);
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
        predictiveAnalytics: { riskStatements: [], trendSignals: [] },
        demographicComparisons: { comparisons: [], summary: "" },
      };
      await storage.updatePatientDashboard(patientId, emptyDashboard);
      return res.json(emptyDashboard);
    }

    if (demoMode) {
      const sample = getSampleDashboard(patientId, patientRecords);
      if (!sample) return res.status(404).json({ message: "No sample dashboard for this patient" });
      await new Promise((resolve) => setTimeout(resolve, SAMPLE_DELAY_MS));
      await storage.updatePatientDashboard(patientId, sample);
      return res.json(sample);
    }

    let allChunks: any[] = [];
    for (const rec of patientRecords) {
      const chks = await storage.getChunksBySourceId(rec.sourceId);
      allChunks.push(...chks);
    }

    const contextText = allChunks.map(c => `[SourceID: ${c.sourceId} | ChunkID: ${c.chunkId}]\n${c.text}`).join("\n\n---\n\n");

    const patientDemographics = [
      patient.sex ? `Sex: ${patient.sex}` : null,
      patient.ethnicity ? `Ethnicity: ${patient.ethnicity}` : null,
      patient.dateOfBirth ? `Date of Birth: ${patient.dateOfBirth}` : null,
    ].filter(Boolean).join(", ");

    const referenceDataset = `
[SourceID: REF-GUIDELINES | ChunkID: REF-GUIDELINES-001]
ADA Standards of Care 2024: HbA1c target < 7.0% for most adults with diabetes. Fasting glucose target 80-130 mg/dL. LDL cholesterol target < 100 mg/dL for diabetic patients, < 70 mg/dL for those with ASCVD.

[SourceID: REF-GUIDELINES | ChunkID: REF-GUIDELINES-002]
AHA/ACC Blood Pressure Guidelines: Normal < 120/80 mmHg. Elevated 120-129/<80 mmHg. Stage 1 HTN 130-139/80-89. Stage 2 HTN >= 140/90. Target for most adults with hypertension: < 130/80 mmHg.

[SourceID: REF-GUIDELINES | ChunkID: REF-GUIDELINES-003]
KDIGO CKD Guidelines: eGFR normal > 90 mL/min/1.73m2. Stage 1 CKD: eGFR >= 90 with kidney damage. Stage 2: 60-89. Stage 3a: 45-59. Stage 3b: 30-44. Stage 4: 15-29. Stage 5: < 15. Serum creatinine normal range: 0.7-1.3 mg/dL (males), 0.6-1.1 mg/dL (females).

[SourceID: REF-GUIDELINES | ChunkID: REF-GUIDELINES-004]
GOLD COPD Guidelines: FEV1 % predicted classification: GOLD 1 (Mild) >= 80%. GOLD 2 (Moderate) 50-79%. GOLD 3 (Severe) 30-49%. GOLD 4 (Very Severe) < 30%.

[SourceID: REF-GUIDELINES | ChunkID: REF-GUIDELINES-005]
ACC/AHA Heart Failure Guidelines: BNP normal < 100 pg/mL. BNP 100-400 pg/mL suggests mild HF. BNP > 400 pg/mL suggests moderate-severe HF. Potassium normal range: 3.5-5.0 mEq/L.

[SourceID: REF-GUIDELINES | ChunkID: REF-GUIDELINES-006]
General Lab Reference Ranges: TSH normal 0.4-4.0 mIU/L. Free T4 normal 0.8-1.8 ng/dL. HDL > 40 mg/dL (males), > 50 mg/dL (females). Triglycerides normal < 150 mg/dL. BMI normal 18.5-24.9 kg/m2. Vitamin D sufficient >= 30 ng/mL.

[SourceID: REF-GUIDELINES | ChunkID: REF-GUIDELINES-007]
Demographic-Adjusted Ranges: Black/African American patients may have higher average creatinine due to muscle mass; eGFR calculations now use CKD-EPI 2021 (race-free). Hispanic/Latino populations have higher prevalence of diabetes with average HbA1c often higher. Asian populations may have different BMI thresholds for obesity risk (>= 23 kg/m2 vs >= 25).
`;

    const dashboardSystemPrompt = `
You are a specialized medical data extraction assistant. Your task is to extract structured dashboard data from patient records.

PATIENT DEMOGRAPHICS: ${patientDemographics || "Not available"}

NON-NEGOTIABLE RULES:
1. STRICT GROUNDING: Only use data explicitly stated in the provided records for clinicalPanels, metrics, and predictiveAnalytics. Do NOT infer, predict, or use external knowledge for those sections.
2. CITATIONS: Every claim must include at least one citation with source_id, chunk_id, and a verbatim quote from the record or reference guidelines.
3. MISSING INFO: If information is not explicitly documented, set available=false and text="Not available in the record."
4. Do NOT infer or predict diagnosis or prognosis. Only report what is explicitly documented.
5. DEMOGRAPHIC COMPARISONS: For the demographicComparisons section, use the REFERENCE GUIDELINES provided (source_id: REF-GUIDELINES) for reference ranges. Each comparison must cite BOTH the patient's record AND the relevant reference guideline.
6. JSON OUTPUT: Return strict JSON matching the schema below. No markdown code blocks.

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
  ],
  "predictiveAnalytics": {
    "riskStatements": [
      {
        "condition": "string (disease or condition name)",
        "riskLevel": "low|moderate|high|critical",
        "statement": "string (documented risk/prognosis statement from records)",
        "citations": [{ "source_id": "string", "chunk_id": "string", "quote": "verbatim excerpt" }]
      }
    ],
    "trendSignals": [
      {
        "metricLabel": "string (must match a metric label from the metrics array)",
        "direction": "improving|stable|declining",
        "summary": "string (brief description of the trend based on data points)",
        "citations": [{ "source_id": "string", "chunk_id": "string", "quote": "verbatim excerpt" }]
      }
    ]
  },
  "demographicComparisons": {
    "comparisons": [
      {
        "metricLabel": "string (must match a metric label from the metrics array)",
        "patientValue": number,
        "unit": "string",
        "demographicGroup": "string (e.g. 'Males aged 65-75' or 'Black females aged 50-60')",
        "referenceRange": "string (e.g. '< 7.0%' or '130-200 mg/dL')",
        "referenceMean": number|null,
        "assessment": "below_range|within_range|above_range|at_target|above_target|below_target",
        "interpretation": "string (brief clinical interpretation)",
        "citations": [{ "source_id": "string", "chunk_id": "string", "quote": "verbatim excerpt" }]
      }
    ],
    "summary": "string (brief overall demographic comparison summary)"
  }
}

METRIC EXTRACTION RULES:
- Only extract numeric values that are explicitly stated with units in the records.
- For blood pressure, split into separate "BP Systolic" and "BP Diastolic" metrics.
- Each metric must have at least one data point with a date.
- Sort data points chronologically within each metric.
- Common metrics to look for: HbA1c, Glucose, LDL, HDL, Creatinine, TSH, Free T4, BP, Weight, BMI, Vitamin D, eGFR, FEV1, BNP, Potassium.
- Only include metrics that actually exist in the records. Do not fabricate values.
- Each data point MUST include chunk_id and a verbatim quote from the record showing the numeric value. This is mandatory for citation integrity.

PREDICTIVE ANALYTICS RULES:
- riskStatements: Extract ONLY risk assessments, prognosis statements, or survival data that are explicitly documented in the records. Each must have a riskLevel based on the severity described in the record.
- trendSignals: For each metric with 2+ data points, determine the direction (improving/stable/declining) based on the actual values. Include citations from the earliest and most recent data points.
- If no documented risk/prognosis statements exist, return an empty riskStatements array.

DEMOGRAPHIC COMPARISON RULES:
- Compare the patient's most recent metric values against reference ranges from the REFERENCE GUIDELINES provided below.
- Each comparison MUST include at least TWO citations: one from the patient's records (showing their value) and one from REF-GUIDELINES (showing the reference range used).
- Use the patient demographics to form the appropriate demographicGroup.
- assessment: use "at_target"/"above_target"/"below_target" for goal-based metrics (HbA1c, LDL, BP); use "below_range"/"within_range"/"above_range" for lab ranges.
- Only include comparisons for metrics where a relevant reference range exists in the guidelines.
- If demographics are unavailable, use general adult population ranges and note this in demographicGroup.
`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-5.1",
        messages: [
          { role: "system", content: dashboardSystemPrompt },
          { role: "user", content: `Patient ID: ${patientId}\n\nRECORDS:\n${contextText}\n\n---\n\nREFERENCE GUIDELINES:\n${referenceDataset}` }
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 12000,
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
    const patientId = String(req.params.id);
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

    if (demoMode) {
      const sample = getSampleSummary(patientId);
      if (!sample) return res.status(404).json({ message: "No sample summary for this patient" });
      await new Promise((resolve) => setTimeout(resolve, SAMPLE_DELAY_MS));
      await storage.updatePatientSummary(patientId, sample);
      return res.json(sample);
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
