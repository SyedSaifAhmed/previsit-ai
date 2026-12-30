import type {
  Citation,
  DashboardMetric,
  DashboardResponse,
  DemographicComparison,
  RecordItem,
  RiskStatement,
  SummaryItem,
  SummaryResponse,
  TrendSignal,
} from "@shared/schema";

// Pre-written results for the synthetic demo patients, used when no AI key is set.
// Quotes are copied word for word from the seeded records. Chart values are read
// from the records themselves, so they always match their source.

type Cite = [doc: string, quote: string];
type Item = [text: string, ...cites: Cite[]];
type Direction = TrendSignal["direction"];

interface Sample {
  changed: Item[];
  trends: Item[];
  context: Item[];
  missing: Item[];
  warnings: string[];
  presenting: Item[];
  diagnosis: Item[];
  plan: Item[];
  metrics: MetricKey[];
  risks: [condition: string, level: RiskStatement["riskLevel"], ...item: Item][];
  signals: [metric: MetricKey, direction: Direction, summary: string][];
  group: string;
  comparisons: [
    metric: MetricKey,
    reference: ReferenceKey,
    assessment: DemographicComparison["assessment"],
    interpretation: string,
  ][];
  comparisonSummary: string;
}

const METRICS = {
  hba1c: ["HbA1c", "%", /HbA1c: ([\d.]+)%|HbA1c is ([\d.]+)%/],
  glucose: ["Glucose", "mg/dL", /(?:Fasting glucose|Fasting Glucose|Glucose):? ([\d.]+) mg\/dL/],
  systolic: ["BP Systolic", "mmHg", /BP(?: at visit)?: (\d+)\/\d+/],
  diastolic: ["BP Diastolic", "mmHg", /BP(?: at visit)?: \d+\/(\d+)/],
  ldl: ["LDL", "mg/dL", /LDL: ([\d.]+) mg\/dL/],
  egfr: ["eGFR", "mL/min", /eGFR: ([\d.]+) mL\/min/],
  creatinine: ["Creatinine", "mg/dL", /Creatinine: ([\d.]+) mg\/dL/],
  weight: ["Weight", "lbs", /Weight: ([\d.]+) lbs/],
  tsh: ["TSH", "uIU/mL", /TSH: ([\d.]+) uIU\/mL/],
  freeT4: ["Free T4", "ng/dL", /Free T4: ([\d.]+) ng\/dL/],
  vitaminD: ["Vitamin D", "ng/mL", /Vitamin D: ([\d.]+) ng\/mL/],
  pain: ["Pain Level", "/10", /pain level (\d+)\/10/],
  hemoglobin: ["Hemoglobin", "g/dL", /Hemoglobin: ([\d.]+) g\/dL/],
  bnp: ["BNP", "pg/mL", /BNP: ([\d.]+) pg\/mL/],
  lvef: ["LVEF", "%", /LVEF ([\d.]+)%/],
  cea: ["CEA", "ng/mL", /CEA: ([\d.]+) ng\/mL/],
  tumor: ["Tumor Size", "cm", /(?:CT Chest: |tumor reduced to |Residual )([\d.]+) cm/],
  uacr: ["UACR", "mg/g", /UACR\)?: ([\d.]+) mg\/g/],
  fev1: ["FEV1 (% predicted)", "%", /FEV1(?: \([^)]*\))?: [\d.]+ L \((\d+)% predicted\)/],
  o2: ["O2 Saturation", "%", /O2 Sat: (\d+)%/],
  tir: ["Time in Range", "%", /Time in Range(?: \([^)]*\))?: (\d+)%/],
  tbr: ["Time Below Range", "%", /Time below range(?: \([^)]*\))?: (\d+)%/],
} satisfies Record<string, [label: string, unit: string, pattern: RegExp]>;
type MetricKey = keyof typeof METRICS;

const REFERENCES = {
  hba1c: ["< 7.0%", "001", "HbA1c target < 7.0% for most adults with diabetes."],
  ldl: ["< 100 mg/dL", "001", "LDL cholesterol target < 100 mg/dL for diabetic patients"],
  bp: ["< 130 mmHg", "002", "Target for most adults with hypertension: < 130/80 mmHg."],
  egfr: ["> 90 mL/min", "003", "eGFR normal > 90 mL/min/1.73m2."],
  creatinineF: ["0.6-1.1 mg/dL", "003", "0.6-1.1 mg/dL (females)"],
  fev1: [">= 80% (mild) / 30-49% (severe)", "004", "GOLD 3 (Severe) 30-49%."],
  bnp: ["< 100 pg/mL", "005", "BNP normal < 100 pg/mL."],
  tsh: ["0.4-4.0 mIU/L", "006", "TSH normal 0.4-4.0 mIU/L."],
  freeT4: ["0.8-1.8 ng/dL", "006", "Free T4 normal 0.8-1.8 ng/dL."],
  vitaminD: [">= 30 ng/mL", "006", "Vitamin D sufficient >= 30 ng/mL."],
} satisfies Record<string, [range: string, chunk: string, quote: string]>;
type ReferenceKey = keyof typeof REFERENCES;

const SAMPLES: Record<string, Sample> = {
  "PT-101": {
    changed: [
      ["HbA1c fell to 6.8% from 7.4% in June.", ["101-05", "HbA1c: 6.8% (Improved from 7.4%)"]],
      ["Lisinopril was increased to 20mg daily for blood pressure control.", ["101-06", "Increase Lisinopril to 20mg daily for better BP control."]],
      ["Patient reports better diet and is walking 20 minutes daily.", ["101-06", "Patient reports better dietary compliance. Walking 20 min daily."]],
    ],
    trends: [
      ["HbA1c improved steadily from 7.8% to 6.8% between March and November 2025.", ["101-01", "HbA1c is 7.8%"], ["101-05", "HbA1c: 6.8%"]],
      ["Blood pressure came down from 152/95 to 135/85.", ["101-01", "BP: 152/95"], ["101-06", "BP: 135/85"]],
      ["LDL dropped from 145 to 118 mg/dL, with atorvastatin added in June.", ["101-01", "LDL: 145 mg/dL"], ["101-03", "Add Atorvastatin 20mg daily."], ["101-05", "LDL: 118 mg/dL (Improved on statin)"]],
      ["eGFR drifted slightly lower, from 82 to 78 mL/min.", ["101-01", "eGFR: 82 mL/min"], ["101-05", "eGFR: 78 mL/min"]],
    ],
    context: [
      ["Mild shortness of breath on exertion was reported at the October cardiology consult.", ["101-04", "Patient complains of mild shortness of breath on exertion."]],
      ["Echo showed normal LVEF with mild left ventricular hypertrophy.", ["101-04", "Echo: LVEF 55% (normal). Mild left ventricular hypertrophy consistent with longstanding hypertension."]],
      ["Chest X-ray noted borderline cardiomegaly.", ["101-08", "Borderline cardiomegaly. No acute cardiopulmonary disease."]],
    ],
    missing: [
      ["No stress test result is in the record. It was planned only if symptoms persisted.", ["101-04", "Will order Stress Test if symptoms persist."]],
      ["The November note does not say whether the shortness of breath resolved."],
      ["No outcome is recorded for the dietitian referral.", ["101-01", "Refer to dietitian."]],
    ],
    warnings: ["Shortness of breath on exertion (Oct 2025) has no documented follow-up."],
    presenting: [
      ["Mild shortness of breath on exertion", ["101-04", "Patient complains of mild shortness of breath on exertion."]],
      ["Poor dietary adherence at first visit, improved by November", ["101-01", "Patient reports poor dietary adherence."], ["101-06", "Patient reports better dietary compliance."]],
    ],
    diagnosis: [
      ["Type 2 Diabetes", ["101-07", "Metformin 1000mg - Twice daily (for Type 2 Diabetes)"]],
      ["Hypertension", ["101-07", "Lisinopril 20mg - Once daily (for Hypertension)"]],
      ["Hyperlipidemia", ["101-07", "Atorvastatin 20mg - Once daily at bedtime (for Hyperlipidemia)"]],
    ],
    plan: [
      ["Continue current regimen with lisinopril at 20mg daily", ["101-06", "Continue current regimen. Increase Lisinopril to 20mg daily for better BP control."]],
      ["Recheck in 3 months", ["101-06", "Recheck in 3 months."]],
    ],
    metrics: ["hba1c", "systolic", "diastolic", "ldl", "glucose", "egfr"],
    risks: [],
    signals: [
      ["hba1c", "improving", "Down from 7.8% to 6.8% over eight months."],
      ["systolic", "improving", "Down from 152 to 135 mmHg."],
      ["ldl", "improving", "Down from 145 to 118 mg/dL."],
    ],
    group: "Black or African American male, early 60s",
    comparisons: [
      ["hba1c", "hba1c", "at_target", "Latest HbA1c is under the 7.0% target."],
      ["systolic", "bp", "above_target", "Improved, but still above the 130 mmHg target."],
      ["ldl", "ldl", "above_target", "Lower on a statin, but above the target for patients with diabetes."],
    ],
    comparisonSummary: "Blood sugar is at target. Blood pressure and LDL are improving but remain above target.",
  },
  "PT-102": {
    changed: [
      ["TSH came down to 4.2 from 8.5 uIU/mL after starting levothyroxine.", ["102-05", "TSH: 4.2 uIU/mL (Improved from 8.5)"]],
      ["Patient reports moderate improvement in energy.", ["102-04", "Patient reports moderate improvement in energy since starting Levothyroxine."]],
      ["Vitamin D returned to normal at 35 ng/mL.", ["102-05", "Vitamin D: 35 ng/mL (Normal, improved from 22)"]],
    ],
    trends: [
      ["Thyroid function improved on both TSH and Free T4.", ["102-02", "TSH: 8.5 uIU/mL (High)"], ["102-05", "Free T4: 1.1 ng/dL (Normal)"]],
      ["Weight is down 2 lbs, from 158 to 156 lbs.", ["102-01", "Weight: 158 lbs."], ["102-04", "Weight: 156 lbs (down 2 lbs)."]],
    ],
    context: [
      ["The original complaint was fatigue with a 5 lb weight gain over 2 months.", ["102-01", "Patient reports increasing fatigue and weight gain (5 lbs in 2 months)."]],
      ["Current treatment is levothyroxine 50mcg with vitamin D3 and calcium.", ["102-03", "Levothyroxine 50mcg - Once daily on empty stomach"], ["102-03", "Calcium Carbonate 600mg - Twice daily"]],
    ],
    missing: [
      ["No clinician review of the November 11 labs is recorded.", ["102-04", "Follow up with lab results."]],
      ["The record does not say how calcium and levothyroxine doses are spaced through the day."],
      ["Thyroid antibody testing: Not available in the record."],
    ],
    warnings: [],
    presenting: [["Increasing fatigue and weight gain", ["102-01", "Patient reports increasing fatigue and weight gain (5 lbs in 2 months)."]]],
    diagnosis: [
      ["Subclinical hypothyroidism", ["102-02", "Interpretation: Subclinical Hypothyroidism."]],
      ["Vitamin D insufficiency, since corrected", ["102-02", "Vitamin D insufficiency."], ["102-05", "Vitamin D: 35 ng/mL (Normal, improved from 22)"]],
    ],
    plan: [["Continue current medications and follow up on labs", ["102-04", "Continue current medications. Follow up with lab results."]]],
    metrics: ["tsh", "freeT4", "vitaminD", "weight"],
    risks: [],
    signals: [
      ["tsh", "improving", "Down from 8.5 to 4.2 uIU/mL on levothyroxine."],
      ["freeT4", "improving", "Up from 0.8 to 1.1 ng/dL."],
      ["vitaminD", "improving", "Up from 22 to 35 ng/mL."],
    ],
    group: "White female, mid 40s",
    comparisons: [
      ["tsh", "tsh", "above_range", "Much improved, and now just above the upper limit of 4.0."],
      ["freeT4", "freeT4", "within_range", "Within the normal range."],
      ["vitaminD", "vitaminD", "within_range", "Now at a sufficient level."],
    ],
    comparisonSummary: "Free T4 and vitamin D are in range. TSH is close to the upper limit of normal.",
  },
  "PT-103": {
    changed: [
      ["Right knee arthroscopy with partial meniscectomy was completed without complications.", ["103-01", "Partial meniscectomy performed without complications."]],
      ["Pain is down to 3/10 from 7/10 after surgery.", ["103-02", "Patient reports pain level 3/10 (down from 7/10 post-op)."]],
      ["Physical therapy has started.", ["103-02", "Started physical therapy."]],
    ],
    trends: [
      ["Recovery is on track at 2 weeks, with the incision healing and no infection.", ["103-02", "Incision healing well, no signs of infection."]],
      ["Blood pressure was 132/80 before surgery and 128/78 after.", ["103-05", "BP: 132/80"], ["103-02", "BP: 128/78"]],
    ],
    context: [
      ["Mild swelling remained and flexion reached 110 degrees.", ["103-02", "Mild swelling remains."], ["103-02", "ROM: 0-110 degrees flexion."]],
      ["Grade II chondromalacia was found during surgery.", ["103-01", "Grade II chondromalacia of medial femoral condyle."]],
      ["Ibuprofen 600mg three times daily is listed alongside lisinopril and aspirin.", ["103-04", "Ibuprofen 600mg - Three times daily with food"], ["103-04", "Lisinopril 10mg - Once daily (for hypertension)"], ["103-04", "Aspirin 81mg - Once daily"]],
    ],
    missing: [
      ["No kidney function labs are recorded after surgery. The last eGFR was pre-op.", ["103-05", "eGFR: 92 mL/min"]],
      ["A stop date for ibuprofen: Not available in the record."],
      ["Physical therapy progress notes: Not available in the record."],
    ],
    warnings: [],
    presenting: [["Knee pain and mild swelling after surgery", ["103-02", "Mild swelling remains. Patient reports pain level 3/10 (down from 7/10 post-op)."]]],
    diagnosis: [
      ["Medial meniscus tear with Grade II chondromalacia", ["103-01", "Medial meniscus tear, Grade II chondromalacia of medial femoral condyle."]],
      ["Hypertension", ["103-04", "Lisinopril 10mg - Once daily (for hypertension)"]],
    ],
    plan: [["Physical therapy, with ibuprofen for pain", ["103-02", "Started physical therapy. Ibuprofen 600mg TID for pain management."]]],
    metrics: ["pain", "systolic", "egfr", "hemoglobin"],
    risks: [],
    signals: [["systolic", "stable", "132 mmHg before surgery and 128 mmHg after."]],
    group: "Hispanic or Latino male, mid 50s",
    comparisons: [
      ["systolic", "bp", "at_target", "Just under the 130 mmHg target."],
      ["egfr", "egfr", "within_range", "Kidney function was normal before surgery."],
    ],
    comparisonSummary: "Blood pressure and pre-operative kidney function are both within target.",
  },
  "PT-104": {
    changed: [
      ["BNP fell again to 480 pg/mL.", ["104-07", "BNP: 480 pg/mL (Continued Improvement)"]],
      ["Spironolactone 25mg daily was added in August.", ["104-05", "Add Spironolactone 25mg daily."]],
      ["Ferritin rose to 85 ng/mL after IV iron.", ["104-07", "Ferritin: 85 ng/mL (Improved after IV iron)"]],
    ],
    trends: [
      ["LVEF improved from 30% to 40% between January and August 2025.", ["104-01", "LVEF 30% (severely reduced)"], ["104-05", "LVEF 40% (improved from 35%)"]],
      ["BNP dropped from 1850 to 480 pg/mL.", ["104-02", "BNP: 1850 pg/mL"], ["104-07", "BNP: 480 pg/mL"]],
      ["Kidney function slowly declined, with eGFR falling from 45 to 38 mL/min.", ["104-02", "eGFR: 45 mL/min (Stage 3a CKD)"], ["104-07", "eGFR: 38 mL/min"]],
    ],
    context: [
      ["Symptoms improved from NYHA Class III to Class II.", ["104-01", "NYHA Class III"], ["104-05", "NYHA Class: Improved to Class II."]],
      ["Device evaluation is planned if ejection fraction stops improving.", ["104-05", "CRT/ICD evaluation if EF does not continue to improve."]],
      ["Potassium was 4.4 mEq/L on the first labs after spironolactone was added.", ["104-07", "Potassium: 4.4 mEq/L"]],
    ],
    missing: [
      ["No echo is recorded after August 2025, so the CRT/ICD question is open.", ["104-05", "Repeat Echo: LVEF 40% (improved from 35%)."]],
      ["No visit note accompanies the November labs."],
      ["The decision to start IV iron is not described in any visit note.", ["104-08", "Iron sucrose IV - Monthly infusion (for iron deficiency anemia)"]],
    ],
    warnings: ["eGFR has declined at every check, from 45 to 38 mL/min, while heart failure therapy was increased."],
    presenting: [["Shortness of breath on exertion, orthopnea and leg swelling at diagnosis", ["104-01", "Progressive dyspnea on exertion over 3 months, orthopnea, and bilateral lower extremity edema."]]],
    diagnosis: [
      ["Heart failure with reduced ejection fraction", ["104-01", "Heart Failure with Reduced Ejection Fraction (HFrEF), NYHA Class III."]],
      ["Iron deficiency anemia", ["104-08", "(for iron deficiency anemia)"]],
    ],
    plan: [
      ["Estimated 5-year survival is now about 65%", ["104-05", "estimated 5-year survival rate now approximately 65%"]],
      ["Continue medications and add spironolactone", ["104-05", "Continue current medications. Add Spironolactone 25mg daily."]],
    ],
    metrics: ["bnp", "lvef", "egfr", "creatinine", "weight", "hemoglobin"],
    risks: [["Heart failure (HFrEF)", "high", "Estimated 5-year survival improved from about 50% at diagnosis to about 65% in August 2025.", ["104-01", "the estimated 5-year survival rate is approximately 50%"], ["104-05", "estimated 5-year survival rate now approximately 65%"]]],
    signals: [
      ["bnp", "improving", "Down from 1850 to 480 pg/mL."],
      ["lvef", "improving", "Up from 30% to 40%."],
      ["egfr", "declining", "Down from 45 to 38 mL/min."],
    ],
    group: "Asian female, early 70s",
    comparisons: [
      ["bnp", "bnp", "above_range", "Greatly improved, but still well above normal."],
      ["egfr", "egfr", "below_range", "Falls in the Stage 3b range (30-44)."],
      ["creatinine", "creatinineF", "above_range", "Above the reference range for females."],
    ],
    comparisonSummary: "Heart failure markers are improving, while kidney markers remain outside the reference range.",
  },
  "PT-105": {
    changed: [
      ["PET/CT showed a near-complete metabolic response.", ["105-07", "Near-complete metabolic response to treatment."]],
      ["Chemoradiation is complete and durvalumab consolidation is under way.", ["105-05", "Completed chemoradiation and 3 cycles of Durvalumab consolidation."]],
      ["CEA is close to normal at 4.5 ng/mL.", ["105-06", "CEA: 4.5 ng/mL (Near Normal)"]],
    ],
    trends: [
      ["The tumor shrank from 4.5 cm to a residual 1.8 cm nodule.", ["105-01", "4.5 cm right upper lobe mass"], ["105-05", "Residual 1.8 cm nodule right upper lobe"]],
      ["CEA dropped from 12.5 to 4.5 ng/mL.", ["105-02", "CEA: 12.5 ng/mL (Elevated)"], ["105-06", "CEA: 4.5 ng/mL"]],
      ["Weight is down 10 lbs since diagnosis, from 175 to 165 lbs.", ["105-01", "Weight: 175 lbs."], ["105-05", "Weight: 165 lbs."]],
    ],
    context: [
      ["Durvalumab is planned for a total of 12 months.", ["105-05", "Continue Durvalumab consolidation for total of 12 months."]],
      ["The residual nodule may be treatment change or minimal remaining disease.", ["105-07", "Residual nodule likely represents post-treatment changes versus minimal residual disease."]],
      ["Hemoglobin is recovering at 12.8 g/dL.", ["105-06", "Hemoglobin: 12.8 g/dL (Recovering)"]],
    ],
    missing: [
      ["No surveillance CT is recorded after September 2025, though one was planned every 3 months.", ["105-05", "Surveillance CT every 3 months."]],
      ["No outcome is recorded for the pulmonary rehabilitation referral.", ["105-05", "Pulmonary rehabilitation referral."]],
    ],
    warnings: ["No surveillance CT is on file since September 2025. The plan called for one every 3 months."],
    presenting: [["Persistent cough, hemoptysis and weight loss at diagnosis", ["105-01", "Persistent cough for 3 months, hemoptysis, unintentional weight loss of 15 lbs."]]],
    diagnosis: [["Stage IIIA non-small cell lung cancer, adenocarcinoma", ["105-01", "Non-small cell lung cancer (NSCLC), adenocarcinoma."], ["105-01", "Stage IIIA (T2aN2M0)"]]],
    plan: [
      ["3-year disease-free survival estimated at about 45-50%", ["105-05", "adjusted 3-year disease-free survival estimated at approximately 45-50%"]],
      ["Durvalumab every 2 weeks with CT every 3 months", ["105-05", "Continue Durvalumab every 2 weeks. Surveillance CT every 3 months."]],
    ],
    metrics: ["tumor", "cea", "weight", "hemoglobin", "o2", "egfr"],
    risks: [["Stage IIIA NSCLC", "high", "Documented 5-year survival is about 36% for this stage. After treatment response, 3-year disease-free survival is estimated at 45-50%.", ["105-01", "5-year survival rate of approximately 36%"], ["105-05", "adjusted 3-year disease-free survival estimated at approximately 45-50%"]]],
    signals: [
      ["tumor", "improving", "Down from 4.5 cm to 1.8 cm."],
      ["cea", "improving", "Down from 12.5 to 4.5 ng/mL."],
      ["weight", "declining", "Down from 175 to 165 lbs during treatment."],
    ],
    group: "White male, late 60s",
    comparisons: [["egfr", "egfr", "below_range", "Mildly reduced (60-89) and steady through treatment."]],
    comparisonSummary: "Kidney function stayed steady through treatment. The guideline set has no reference range for tumor markers.",
  },
  "PT-106": {
    changed: [
      ["eGFR rose to 47 mL/min and UACR fell to 95 mg/g.", ["106-06", "eGFR: 47 mL/min (Improved from 44)"], ["106-06", "UACR: 95 mg/g (Significantly Improved from 140)"]],
      ["HbA1c improved to 7.1%.", ["106-06", "HbA1c: 7.1% (Improved from 7.6%)"]],
      ["Blood pressure reached 128/76, within the target set in January.", ["106-05", "BP: 128/76."], ["106-01", "Target BP <130/80."]],
    ],
    trends: [
      ["Kidney function improved, with eGFR up from 42 to 47 mL/min.", ["106-02", "eGFR: 42 mL/min (Stage 3b CKD)"], ["106-06", "eGFR: 47 mL/min"]],
      ["Urine protein nearly halved, from 180 to 95 mg/g.", ["106-02", "UACR: 180 mg/g (Moderately Elevated)"], ["106-06", "UACR: 95 mg/g"]],
      ["HbA1c dropped from 8.2% to 7.1%.", ["106-02", "HbA1c: 8.2%"], ["106-06", "HbA1c: 7.1%"]],
    ],
    context: [
      ["Nephrology describes an excellent response to dapagliflozin.", ["106-05", "Excellent response to SGLT2 inhibitor. CKD stable. Diabetic nephropathy improving."]],
      ["Losartan was raised to 100mg and metformin was added in April.", ["106-03", "Increase Losartan to 100mg daily. Add Metformin 500mg BID (safe with eGFR >30)."]],
      ["Dietary counseling on protein and sodium was planned.", ["106-05", "Dietary counseling for protein and sodium restriction."]],
    ],
    missing: [
      ["The 4-month recheck planned in August is not in the record.", ["106-05", "Recheck in 4 months."]],
      ["Iron is prescribed for mild anemia, but no hemoglobin result is recorded.", ["106-07", "Ferrous sulfate 325mg - Once daily (for mild anemia)"]],
      ["Amlodipine is on the medication list, but no note documents starting it.", ["106-07", "Amlodipine 5mg - Once daily (for hypertension)"]],
    ],
    warnings: [],
    presenting: [["Declining kidney function with Type 2 Diabetes", ["106-01", "Referred for declining kidney function in setting of Type 2 Diabetes diagnosed 8 years ago."]]],
    diagnosis: [
      ["Diabetic nephropathy, CKD Stage 3b", ["106-01", "Diabetic nephropathy, CKD Stage 3b."]],
      ["Type 2 Diabetes", ["106-01", "Type 2 Diabetes with suboptimal control."]],
    ],
    plan: [
      ["Risk of dialysis within 5 years estimated below 10%", ["106-05", "risk of progression to dialysis within 5 years estimated at less than 10%"]],
      ["Continue all medications and maintain blood pressure target", ["106-05", "Continue all medications. Maintain BP target."]],
    ],
    metrics: ["egfr", "uacr", "hba1c", "systolic", "creatinine", "glucose"],
    risks: [["Progression to dialysis", "low", "Risk within 5 years is estimated at less than 10% on the current trajectory.", ["106-05", "risk of progression to dialysis within 5 years estimated at less than 10%"]]],
    signals: [
      ["egfr", "improving", "Up from 42 to 47 mL/min."],
      ["uacr", "improving", "Down from 180 to 95 mg/g."],
      ["hba1c", "improving", "Down from 8.2% to 7.1%."],
    ],
    group: "South Asian female, late 30s",
    comparisons: [
      ["hba1c", "hba1c", "above_target", "Very close to the 7.0% target."],
      ["systolic", "bp", "at_target", "Under the 130 mmHg target."],
      ["egfr", "egfr", "below_range", "Improved into the Stage 3a range (45-59)."],
    ],
    comparisonSummary: "Blood pressure is at target, HbA1c is close, and kidney function is reduced but improving.",
  },
  "PT-107": {
    changed: [
      ["BNP rose again to 480 pg/mL.", ["107-05", "BNP: 480 pg/mL (Rising)"]],
      ["FEV1 recovered slightly to 46% predicted.", ["107-05", "FEV1: 1.38 L (46% predicted) - Slightly improved from post-exacerbation"]],
      ["Fluticasone/salmeterol was added after the June exacerbation.", ["107-04", "Add Fluticasone/Salmeterol 250/50 inhaler BID."]],
    ],
    trends: [
      ["BNP climbed from 350 to 420 to 480 pg/mL during 2025.", ["107-02", "BNP: 350 pg/mL (Mildly Elevated)"], ["107-04", "BNP: 420 pg/mL"], ["107-05", "BNP: 480 pg/mL (Rising)"]],
      ["Lung function has not returned to its 48% baseline.", ["107-01", "FEV1: 1.45 L (48% predicted)"], ["107-04", "partially recovered but below previous baseline of 48%"]],
      ["Weight is down 7 lbs, from 195 to 188 lbs.", ["107-02", "Weight: 195 lbs."], ["107-05", "Weight: 188 lbs."]],
    ],
    context: [
      ["He was admitted for 48 hours in June with an acute COPD exacerbation.", ["107-03", "Admitted for 48 hours."]],
      ["Room-air oxygen was 90%. Home oxygen evaluation was planned below 88%.", ["107-05", "O2 Sat: 90%"], ["107-04", "Home O2 evaluation if sats drop below 88%."]],
      ["Pulmonology asked for monitoring of heart failure progression.", ["107-04", "BNP slightly elevated - monitor for CHF progression."]],
    ],
    missing: [
      ["The last echo on record is from 2024, before BNP began rising.", ["107-01", "LVEF 45% on last echo 2024"]],
      ["No outcome is recorded for the pulmonary rehabilitation referral.", ["107-01", "Pulmonary rehabilitation referral."]],
      ["Vaccinations were planned, but none are documented as given.", ["107-01", "Annual influenza and pneumococcal vaccination."]],
    ],
    warnings: [
      "BNP has risen at each check (350, 420, 480 pg/mL) with no repeat echo on file.",
      "Room-air oxygen saturation was 90% in October, close to the 88% home oxygen threshold.",
    ],
    presenting: [
      ["Progressive shortness of breath over 2 years", ["107-01", "Progressive dyspnea over 2 years."]],
      ["Acute worsening with purulent sputum and fever in June", ["107-03", "Acute worsening of dyspnea over 2 days, increased sputum production (purulent), fever 100.8F."]],
    ],
    diagnosis: [["Severe COPD (GOLD III) with heart failure", ["107-01", "Severe COPD (GOLD III) with concurrent HFpEF."]]],
    plan: [
      ["Estimated 4-year mortality of about 40-50%", ["107-04", "estimated 4-year mortality approximately 40-50%"]],
      ["Continue tiotropium with the added combination inhaler", ["107-04", "Add Fluticasone/Salmeterol 250/50 inhaler BID. Continue Tiotropium."]],
    ],
    metrics: ["fev1", "bnp", "o2", "weight", "egfr", "systolic"],
    risks: [["COPD with heart failure", "critical", "BODE Index worsened from 5 to 6, and estimated 4-year mortality rose from 30-40% to 40-50%.", ["107-01", "Estimated 4-year mortality approximately 30-40% based on BODE score."], ["107-04", "Updated BODE Index: 6 (worsened from 5)."], ["107-04", "estimated 4-year mortality approximately 40-50%"]]],
    signals: [
      ["bnp", "declining", "Worsening: up from 350 to 480 pg/mL."],
      ["fev1", "declining", "48% at baseline, 40% during the exacerbation, 46% at last check."],
      ["egfr", "declining", "Down from 62 to 58 mL/min."],
    ],
    group: "Black or African American male, mid 70s",
    comparisons: [
      ["fev1", "fev1", "below_range", "In the GOLD 3 (severe) range."],
      ["bnp", "bnp", "above_range", "Well above normal and rising."],
      ["egfr", "egfr", "below_range", "In the Stage 3a range (45-59)."],
    ],
    comparisonSummary: "Lung, heart and kidney markers are all outside their reference ranges.",
  },
  "PT-108": {
    changed: [
      ["HbA1c reached 6.9%, down from 7.3% in April.", ["108-06", "HbA1c: 6.9% (Improved from 7.3%)"]],
      ["Time in Range rose to 72%, passing the 70% goal.", ["108-05", "Time in Range: 72% (improved from 62%)."], ["108-03", "Target TIR >70%."]],
      ["No hypoglycemic emergencies were reported.", ["108-05", "No hypoglycemic emergencies."]],
    ],
    trends: [
      ["HbA1c improved from 7.9% to 6.9% between January and August 2025.", ["108-02", "HbA1c: 7.9%"], ["108-06", "HbA1c: 6.9%"]],
      ["Time below range fell from 8% to 3%.", ["108-01", "Time below range (<70): 8% - significant hypoglycemia concern."], ["108-05", "Time below range: 3%."]],
      ["Kidney function is normal and steady.", ["108-02", "eGFR: 98 mL/min"], ["108-06", "eGFR: 100 mL/min"]],
    ],
    context: [
      ["Uses a Tandem t:slim X2 pump with a Dexcom G7 sensor.", ["108-01", "On insulin pump therapy (Tandem t:slim X2) with Dexcom G7 CGM."]],
      ["Mild diabetic retinopathy is stable.", ["108-05", "Annual eye exam: Stable mild NPDR, no progression."]],
      ["Fewer low blood sugar episodes since Control-IQ was turned on.", ["108-03", "Patient reports fewer hypoglycemic episodes since Control-IQ activated."]],
    ],
    missing: [
      ["The ophthalmology follow-up planned in August is not in the record.", ["108-05", "Ophthalmology follow-up in 6 months."]],
      ["Current pump settings, such as basal rates and carb ratios: Not available in the record."],
    ],
    warnings: [],
    presenting: [["Variable blood sugar with frequent lows in January", ["108-01", "Suboptimal glycemic control with too much variability. Hypoglycemia frequency too high."]]],
    diagnosis: [
      ["Type 1 Diabetes, diagnosed at age 14", ["108-01", "T1D diagnosed at age 14."]],
      ["Mild non-proliferative diabetic retinopathy", ["108-01", "Mild non-proliferative diabetic retinopathy."]],
    ],
    plan: [
      ["Continue current pump settings", ["108-05", "Continue current insulin pump settings."]],
      ["Annual labs and ophthalmology follow-up", ["108-05", "Annual comprehensive labs. Ophthalmology follow-up in 6 months."]],
    ],
    metrics: ["hba1c", "tir", "tbr", "glucose", "ldl", "egfr"],
    risks: [["Hypoglycemia", "low", "Flagged as a significant concern in January at 8% of time below range. Now 3%, with no emergencies.", ["108-01", "Time below range (<70): 8% - significant hypoglycemia concern."], ["108-05", "Time below range: 3%."]]],
    signals: [
      ["hba1c", "improving", "Down from 7.9% to 6.9%."],
      ["tir", "improving", "Up from 52% to 72%."],
      ["tbr", "improving", "Down from 8% to 3%."],
    ],
    group: "Hispanic or Latino female, early 50s",
    comparisons: [
      ["hba1c", "hba1c", "at_target", "Under the 7.0% target."],
      ["ldl", "ldl", "above_target", "Slightly above the target for patients with diabetes."],
      ["egfr", "egfr", "within_range", "Normal kidney function."],
    ],
    comparisonSummary: "HbA1c and kidney function are at target. LDL is slightly above target.",
  },
};

function toCitation([doc, quote]: Cite): Citation {
  return { source_id: `DOC-${doc}`, chunk_id: `CHK-DOC-${doc}-01`, quote };
}

function toClaim([claim, ...cites]: Item): SummaryItem {
  return { claim, citations: cites.map(toCitation) };
}

function buildMetric(key: MetricKey, records: RecordItem[]): DashboardMetric {
  const [label, unit, pattern] = METRICS[key];
  const dataPoints: DashboardMetric["dataPoints"] = [];
  for (const record of [...records].sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)) {
    const match = record.fullText.match(pattern);
    // A visit note and a lab panel often repeat the same day's value.
    if (!match || dataPoints.some((p) => p.date === record.date)) continue;
    dataPoints.push({
      date: record.date,
      value: Number(match[1] ?? match[2]),
      unit,
      source_id: record.sourceId,
      chunk_id: `CHK-${record.sourceId}-01`,
      quote: match[0],
    });
  }
  return { label, unit, dataPoints };
}

export function getSampleSummary(patientId: string): SummaryResponse | undefined {
  const s = SAMPLES[patientId];
  if (!s) return undefined;
  return {
    patient_id: patientId,
    isSample: true,
    sections: [
      { title: "What changed since last visit", items: s.changed.map(toClaim) },
      { title: "Key trends over time", items: s.trends.map(toClaim) },
      { title: "Important context for the upcoming visit", items: s.context.map(toClaim) },
      { title: "Missing or unclear information", items: s.missing.map(toClaim) },
    ],
    warnings: s.warnings,
  };
}

export function getSampleDashboard(patientId: string, records: RecordItem[]): DashboardResponse | undefined {
  const s = SAMPLES[patientId];
  if (!s) return undefined;

  const panel = (title: string, items: Item[]) => ({
    title,
    available: items.length > 0,
    items: items.map(([text, ...cites]) => ({ text, citations: cites.map(toCitation) })),
  });
  const pointCitations = (key: MetricKey): Citation[] => {
    const points = buildMetric(key, records).dataPoints;
    return points
      .filter((_, i) => i === 0 || i === points.length - 1)
      .map(({ source_id, chunk_id, quote }) => ({ source_id, chunk_id, quote }));
  };

  return {
    patient_id: patientId,
    isSample: true,
    clinicalPanels: [
      panel("Presenting Issues", s.presenting),
      panel("Documented Diagnosis", s.diagnosis),
      panel("Documented Prognosis / Future Outlook / Plan", s.plan),
    ],
    metrics: s.metrics.map((key) => buildMetric(key, records)).filter((m) => m.dataPoints.length > 0),
    predictiveAnalytics: {
      riskStatements: s.risks.map(([condition, riskLevel, statement, ...cites]) => ({
        condition,
        riskLevel,
        statement,
        citations: cites.map(toCitation),
      })),
      trendSignals: s.signals.map(([key, direction, summary]) => ({
        metricLabel: METRICS[key][0],
        direction,
        summary,
        citations: pointCitations(key),
      })),
    },
    demographicComparisons: {
      summary: s.comparisonSummary,
      comparisons: s.comparisons.flatMap(([key, refKey, assessment, interpretation]) => {
        const latest = buildMetric(key, records).dataPoints.at(-1);
        if (!latest) return [];
        const [referenceRange, chunk, quote] = REFERENCES[refKey];
        return [{
          metricLabel: METRICS[key][0],
          patientValue: latest.value,
          unit: latest.unit,
          demographicGroup: s.group,
          referenceRange,
          referenceMean: null,
          assessment,
          interpretation,
          citations: [
            { source_id: latest.source_id, chunk_id: latest.chunk_id, quote: latest.quote },
            { source_id: "REF-GUIDELINES", chunk_id: `REF-GUIDELINES-${chunk}`, quote },
          ],
        }];
      }),
    },
  };
}
