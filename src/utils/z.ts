import { z } from 'zod';

// Common Zod schemas
export const zUuid = z.string().uuid();
export const zId = z.number().int().positive();
export const zIsoDate = z.string().datetime();
export const zOptionalIsoDate = z.string().datetime().optional();

// Pagination schemas
export const zPagination = z.object({
  page: z.string().default('1').transform(Number),
  limit: z.string().default('20').transform(Number),
});

// File upload schemas
export const zFileUpload = z.object({
  key: z.string().optional(), // Optional, will be generated if not provided
  contentType: z.string(),
  fileCategory: z.enum(['media', 'project']).default('media'),
  size: z.number().optional(),
  projectId: z.number().optional(),
  studentId: z.number().optional(),
  title: z.string().optional(),
});

export const zMediaConfirm = z.object({
  key: z.string(),
  fileType: z.string(),
  fileSize: z.number(),
  fileCategory: z.enum(['media', 'project']).default('media'),
  projectId: z.number().optional(),
  studentId: z.number().optional(),
  title: z.string().optional(),
});

export const zMediaDownload = z.object({
  key: z.string(),
});

// Note schemas
export const zNoteType = z.enum(['general', 'session', 'behavior', 'assessment', 'project', 'meeting']);
export const zVisibility = z.enum(['private', 'coaches_only', 'parents_and_coaches', 'org']);

export const zCreateNote = z.object({
  student_id: z.number(),
  type: zNoteType.optional().default('general'),
  visibility: zVisibility.optional().default('parents_and_coaches'),
  title: z.string().optional(),
  details: z.string().optional(),
  metrics: z.any().optional(),
});

// Growth map schemas
export const zGenerateGrowthMap = z.object({
  studentId: z.number(),
  periodStart: z.string().optional(),
  periodEnd: z.string().optional(),
});

// Recommendation schemas
export const zCreateRecommendation = z.object({
  student_id: z.number(),
  type: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  priority: z.number().optional(),
  source: z.string().optional(),
  status: z.string().optional(),
  related_to: z.any().optional(),
});

export const zUpdateRecommendation = z.object({
  type: z.string().optional(),
  title: z.string().optional(),
  description: z.string().optional(),
  priority: z.number().optional(),
  status: z.string().optional(),
  related_to: z.any().optional(),
});

// Query parameter schemas
export const zStudentQuery = z.object({
  studentId: z.string().transform(Number),
});

export const zRecommendationQuery = z.object({
  studentId: z.string().transform(Number).optional(),
});
