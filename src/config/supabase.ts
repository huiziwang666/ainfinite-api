import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { env } from './env';

// Service client for elevated operations (admin/AI jobs)
export const serviceClient = createClient(
  env.SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
  {
    db: { schema: env.SUPABASE_DB_SCHEMA },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

// User client factory - creates client with user JWT for RLS
export const getUserClient = (jwt: string) => {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    db: { schema: env.SUPABASE_DB_SCHEMA },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${jwt}`,
      },
    },
  });
};

// Database types
export interface Profile {
  id: string;
  email: string;
  created_at: string;
  updated_at: string;
  first_name?: string;
  last_name?: string;
  phone_number?: string;
}

export interface Student {
  id: number;
  user_id?: string;
  first_name?: string;
  last_name?: string;
  age?: number;
  grade?: string;
  school?: string;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: number;
  title: string;
  min_grade?: string;
  max_grade?: string;
  duration_minutes?: string;
  topics?: any;
  overview?: string;
  cover_image_url?: string;
  details?: any;
  created_at: string;
  updated_at: string;
}

export interface Note {
  id: number;
  student_id: number;
  author_user_id: string;
  type: 'general' | 'session' | 'behavior' | 'assessment' | 'project' | 'meeting';
  visibility: 'private' | 'coaches_only' | 'parents_and_coaches' | 'org';
  title?: string;
  details?: string;
  metrics?: any;
  created_at: string;
  updated_at: string;
}

export interface MediaAsset {
  id: number;
  s3_key: string;
  file_type: string;
  file_size: number;
  title?: string;
  student_id?: number;
  project_id?: number;
  uploaded_by_user_id: string;
  created_at: string;
}

export interface GrowthMap {
  id: number;
  student_id: number;
  title?: string;
  model_name?: string;
  model_version?: string;
  period_start?: string;
  period_end?: string;
  visibility?: string;
  content?: any;
  inputs?: any;
  generated_at: string;
  generated_by_user_id?: string;
}

export interface Recommendation {
  id: number;
  student_id: number;
  type?: string;
  title?: string;
  description?: string;
  priority?: number;
  source?: string;
  status?: string;
  related_to?: any;
  generated_from_growthmap_id?: number;
  model_version?: string;
  editable: boolean;
  created_at: string;
  updated_at?: string;
}
