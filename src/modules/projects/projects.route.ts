import { Router } from 'express';
import { authMiddleware, AuthenticatedRequest } from '@/middleware/auth';
import { asyncHandler, AppError } from '@/middleware/error';
import { getUserClient } from '@/config/supabase';
import { zStudentQuery } from '@/utils/z';

const router = Router();

// Get student projects
router.get('/student-projects', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const { studentId } = zStudentQuery.parse(req.query);
  
  const userClient = getUserClient(req.jwt);
  
  // Query student projects with RLS enforcement
  const { data: studentProjects, error } = await userClient
    .from('student_projects')
    .select(`
      id,
      status,
      start_at,
      due_at,
      completed_at,
      notes,
      created_at,
      updated_at,
      projects!inner(
        id,
        title,
        min_grade,
        max_grade,
        duration_minutes,
        topics,
        overview,
        cover_image_url
      ),
      profiles!assigned_by(email, first_name, last_name)
    `)
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });

  if (error) {
    req.logger.error({ error, userId: req.user.id, studentId }, 'Failed to fetch student projects');
    throw new AppError('Failed to fetch student projects', 500);
  }

  res.json(studentProjects || []);
}));

// Get project by ID
router.get('/:id', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const projectId = Number(req.params.id);
  
  const userClient = getUserClient(req.jwt);
  
  const { data: project, error } = await userClient
    .from('projects')
    .select(`
      *,
      project_resources(
        id,
        type,
        title,
        description,
        resource_url,
        created_at
      )
    `)
    .eq('id', projectId)
    .single();

  if (error || !project) {
    throw new AppError('Project not found', 404);
  }

  res.json(project);
}));

// Get all projects (public access)
router.get('/', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const userClient = getUserClient(req.jwt);
  
  const { data: projects, error } = await userClient
    .from('projects')
    .select(`
      id,
      title,
      min_grade,
      max_grade,
      duration_minutes,
      topics,
      overview,
      cover_image_url,
      created_at,
      updated_at
    `)
    .order('created_at', { ascending: false });

  if (error) {
    req.logger.error({ error, userId: req.user.id }, 'Failed to fetch projects');
    throw new AppError('Failed to fetch projects', 500);
  }

  res.json(projects || []);
}));

export default router;
