# PreVisitAI - Medical Pre-Visit Summary Tool

## Overview
A clinical pre-visit preparation tool that uses AI (RAG pipeline) to analyze patient medical records and generate structured, citation-backed summaries for physicians before appointments.

## Current State
MVP complete. Features:
- Dashboard showing today's patient schedule with prep status and demographics
- Patient detail view with AI-powered summary generation
- Evidence panel showing source citations with highlighted quotes
- 8 synthetic demo patients with rich longitudinal medical records (notes, labs, imaging, medications)
- Patient demographics: age, sex, ethnicity displayed throughout UI
- Serious patients include documented survival/prognosis data for LLM extraction

## Architecture
- **Frontend**: React + Vite + TanStack Query + Tailwind CSS + Shadcn UI
- **Backend**: Express + Drizzle ORM + PostgreSQL
- **AI**: Replit AI Integration (OpenAI-compatible, gpt-5.1 model)
- **Schema**: patients, records, chunks tables
- **No embeddings**: Summary generation passes all patient chunks directly to LLM (data volume is small enough)

## Key Files
- `shared/schema.ts` - Database schema (patients, records, chunks) + API types (incl. DashboardResponse)
- `shared/routes.ts` - API contract definitions (incl. dashboard endpoints)
- `server/routes.ts` - Backend routes + seed data + RAG summary generation + dashboard generation
- `server/storage.ts` - Database storage interface
- `client/src/pages/Dashboard.tsx` - Patient schedule view
- `client/src/pages/PatientView.tsx` - Patient detail + AI summary + Dashboard tab
- `client/src/pages/PatientDashboardPage.tsx` - Patient dashboard selection page (sidebar nav)
- `client/src/components/PatientDashboard.tsx` - Personalized patient dashboard with clinical panels + metric charts
- `client/src/components/EvidencePanel.tsx` - Citation evidence drawer
- `client/src/components/Layout.tsx` - App layout with sidebar

## Recent Changes
- 2026-02-10: Added Predictive Analytics & Demographic Comparisons to Patient Dashboard
  - Risk Statements: Extracts documented prognosis/risk data from records with severity levels (low/moderate/high/critical)
  - Trend Signals: Analyzes metric direction (improving/stable/declining) based on data points
  - Demographic Comparisons: Compares patient metrics against curated clinical reference guidelines (REF-GUIDELINES source)
  - Curated reference dataset (ADA, AHA/ACC, KDIGO, GOLD, ACC/AHA HF guidelines) included in LLM context for grounded comparisons
  - Each demographic comparison cites both patient record values and reference guideline sources
  - New types: RiskStatement, TrendSignal, PredictiveAnalytics, DemographicComparison, DemographicAnalytics
- 2026-02-10: Added patient demographics (dateOfBirth, sex, ethnicity) to schema and UI
  - 8 diverse synthetic patients with serious conditions (CHF, Lung Cancer, CKD, COPD, Type 1 Diabetes)
  - Rich longitudinal records (5-8 docs per patient) with multiple lab readings over time
  - Demographics displayed in Dashboard table, PatientView header, and PatientDashboardPage cards
  - Serious patients include documented survival/prognosis data for LLM extraction
- 2026-02-10: Added Personalized Patient Dashboard feature
  - Clinical Overview Panels (Presenting Issues, Documented Diagnosis, Prognosis/Plan)
  - Personalized charts for numeric metrics (labs, vitals) extracted from records via LLM
  - All data strictly grounded in patient records with clickable citations
  - Accessible from sidebar ("Patient Dashboards") and as tab in PatientView
  - Uses recharts for line charts and data visualization
- 2026-02-06: Switched from user's OPENAI_API_KEY to Replit AI Integration (no personal API key needed)
- 2026-02-06: Removed unnecessary embedding generation from seed process
- 2026-02-06: Updated model to gpt-5.1 with max_completion_tokens
- 2026-02-06: Fixed navigation to use wouter instead of window.location.href

## User Preferences
- Medical/clinical application context
- Citation-backed AI summaries with source verification
- Clean, professional UI with blue/slate color scheme
