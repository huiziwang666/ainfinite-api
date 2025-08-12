import { Router } from 'express';
import { authMiddleware, AuthenticatedRequest } from '@/middleware/auth';
import { asyncHandler, AppError } from '@/middleware/error';
import { getUserClient } from '@/config/supabase';
import { zId } from '@/utils/z';

const router = Router();

// Get student by ID (with RLS access control)
router.get('/:id', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const studentId = zId.parse(Number(req.params.id));
  
  const userClient = getUserClient(req.jwt);
  
  // Query with RLS - only returns if user has access
  const { data: student, error } = await userClient
    .from('students')
    .select(`
      *,
      student_parents!inner(
        parent_id,
        profiles!inner(email, first_name, last_name)
      ),
      student_coaches!inner(
        coach_id,
        profiles!inner(email, first_name, last_name)
      )
    `)
    .eq('id', studentId)
    .single();

  if (error || !student) {
    req.logger.warn({ error, studentId, userId: req.user.id }, 'Student not found or access denied');
    throw new AppError('Student not found or access denied', 404);
  }

  req.logger.info({
    userId: req.user.id,
    studentId,
  }, 'Student retrieved');

  res.json(student);
}));

// Get students accessible to the current user
router.get('/', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const userClient = getUserClient(req.jwt);
  
  // Query students where user is parent, coach, or the student themselves
  const { data: students, error } = await userClient
    .from('students')
    .select(`
      id,
      first_name,
      last_name,
      age,
      grade,
      school,
      avatar_url,
      created_at,
      updated_at
    `)
    .or(`user_id.eq.${req.user.id},student_parents.parent_id.eq.${req.user.id},student_coaches.coach_id.eq.${req.user.id}`);

  if (error) {
    req.logger.error({ error, userId: req.user.id }, 'Failed to fetch students');
    throw new AppError('Failed to fetch students', 500);
  }

  res.json(students || []);
}));

export default router;
