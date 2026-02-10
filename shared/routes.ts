import { z } from 'zod';
import { insertPatientSchema, insertRecordSchema, patients, records } from './schema';

// ============================================
// SHARED ERROR SCHEMAS
// ============================================
export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

// ============================================
// API CONTRACT
// ============================================
export const api = {
  patients: {
    list: {
      method: 'GET' as const,
      path: '/api/patients',
      responses: {
        200: z.array(z.custom<typeof patients.$inferSelect>()),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/patients/:id',
      responses: {
        200: z.custom<typeof patients.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    records: {
      method: 'GET' as const,
      path: '/api/patients/:id/records',
      responses: {
        200: z.array(z.custom<typeof records.$inferSelect>()),
        404: errorSchemas.notFound,
      },
    },
    generateSummary: {
      method: 'POST' as const,
      path: '/api/patients/:id/generate_summary',
      input: z.object({}), // No body needed, just triggers generation
      responses: {
        200: z.any(), // Returns the SummaryResponse json
        404: errorSchemas.notFound,
        500: errorSchemas.internal,
      },
    },
  },
  records: {
     get: {
      method: 'GET' as const,
      path: '/api/records/:id', // sourceId
      responses: {
        200: z.custom<typeof records.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
  },
  dashboard: {
    generate: {
      method: 'POST' as const,
      path: '/api/patients/:id/generate_dashboard',
      input: z.object({}),
      responses: {
        200: z.any(),
        404: errorSchemas.notFound,
        500: errorSchemas.internal,
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/patients/:id/dashboard',
      responses: {
        200: z.any(),
        404: errorSchemas.notFound,
      },
    },
  }
};

// ============================================
// REQUIRED: buildUrl helper
// ============================================
export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
