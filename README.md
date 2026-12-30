# PreVisitAI

A prototype that helps doctors prepare for appointments. It turns a patient's records into a short pre-visit summary and a dashboard, and every claim links back to the exact quote in the source record.

**[Open the live demo](https://syedsaifahmed.github.io/previsit-ai/)**

> All patients are fictional. The live demo shows pre-written sample results and makes no AI calls. This is a portfolio project, not a medical device.

## What to try

1. Open **Margaret Chen** to see a finished summary.
2. Click a tag such as `DOC-104-07` to see the source quote.
3. Open her **Dashboard** tab for trends, risks and guideline comparisons.
4. Open any other patient and click **Generate Summary**.

## How it's built

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Recharts
- **Backend:** Express, PostgreSQL, Drizzle ORM
- **AI:** an OpenAI model returns structured JSON with a citation for each claim

The full app has a server and database. The live demo is a static build that answers the same API requests in the browser from saved data.

## Run it

Demo only, with no database or AI key:

```sh
npm install
npm run dev:demo
```

Full app, which needs PostgreSQL:

```sh
export DATABASE_URL=postgresql://...
npm run db:push
npm run dev
```

Without an AI key, the full app also uses the sample results. For live AI, set `AI_INTEGRATIONS_OPENAI_API_KEY` and, for a custom endpoint, `AI_INTEGRATIONS_OPENAI_BASE_URL`.
