import { Router } from 'express';
import { authMiddleware, AuthenticatedRequest } from '@/middleware/auth';
import { asyncHandler, AppError } from '@/middleware/error';
import { getUserClient, serviceClient } from '@/config/supabase';
import { zCreateRecommendation, zUpdateRecommendation, zRecommendationQuery } from '@/utils/z';

const router = Router();

// Get recommendations for a student
router.get('/', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const { studentId } = zRecommendationQuery.parse(req.query);
  
  const userClient = getUserClient(req.jwt);
  
  let query = userClient
    .from('recommendations')
    .select(`
      id,
      student_id,
      type,
      title,
      description,
      priority,
      source,
      status,
      related_to,
      model_version,
      editable,
      created_at,
      updated_at,
      students!inner(id, first_name, last_name)
    `)
    .order('priority', { ascending: false })
    .order('created_at', { ascending: false });

  if (studentId) {
    query = query.eq('student_id', studentId);
  }

  const { data: recommendations, error } = await query;

  if (error) {
    req.logger.error({ error, userId: req.user.id, studentId }, 'Failed to fetch recommendations');
    throw new AppError('Failed to fetch recommendations', 500);
  }

  res.json(recommendations || []);
}));

// Create a new recommendation
router.post('/', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const recommendationData = zCreateRecommendation.parse(req.body);
  
  const userClient = getUserClient(req.jwt);
  
  // Check if user has access to the student (must be coach or admin)
  const { data: access, error: accessError } = await userClient
    .from('student_coaches')
    .select('coach_id')
    .eq('student_id', recommendationData.student_id)
    .eq('coach_id', req.user.id)
    .single();

  if (accessError) {
    throw new AppError('Access denied - must be a coach for this student', 403);
  }

  // Create recommendation
  const { data: recommendation, error } = await serviceClient
    .from('recommendations')
    .insert({
      ...recommendationData,
      editable: true,
    })
    .select()
    .single();

  if (error) {
    req.logger.error({ error, userId: req.user.id, recommendationData }, 'Failed to create recommendation');
    throw new AppError('Failed to create recommendation', 500);
  }

  req.logger.info({
    userId: req.user.id,
    recommendationId: recommendation.id,
    studentId: recommendationData.student_id,
  }, 'Recommendation created');

  res.status(201).json(recommendation);
}));

// Update a recommendation
router.patch('/:id', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const recommendationId = Number(req.params.id);
  const updateData = zUpdateRecommendation.parse(req.body);
  
  const userClient = getUserClient(req.jwt);
  
  // Get the recommendation and check access
  const { data: recommendation, error: fetchError } = await userClient
    .from('recommendations')
    .select(`
      id,
      student_id,
      editable,
      students!inner(
        student_coaches!inner(coach_id)
      )
    `)
    .eq('id', recommendationId)
    .single();

  if (fetchError || !recommendation) {
    throw new AppError('Recommendation not found or access denied', 404);
  }

  if (!recommendation.editable) {
    throw new AppError('This recommendation is not editable', 403);
  }

  // Check if user is a coach for this student
  const isCoach = (recommendation.students as any).student_coaches.some(
    (sc: any) => sc.coach_id === req.user.id
  );

  if (!isCoach) {
    throw new AppError('Access denied - must be a coach for this student', 403);
  }

  // Update recommendation
  const { data: updatedRecommendation, error } = await serviceClient
    .from('recommendations')
    .update({
      ...updateData,
      updated_at: new Date().toISOString(),
    })
    .eq('id', recommendationId)
    .select()
    .single();

  if (error) {
    req.logger.error({ error, userId: req.user.id, recommendationId }, 'Failed to update recommendation');
    throw new AppError('Failed to update recommendation', 500);
  }

  req.logger.info({
    userId: req.user.id,
    recommendationId,
    updateData,
  }, 'Recommendation updated');

  res.json(updatedRecommendation);
}));

// Get recommendation by ID
router.get('/:id', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const recommendationId = Number(req.params.id);
  
  const userClient = getUserClient(req.jwt);
  
  const { data: recommendation, error } = await userClient
    .from('recommendations')
    .select(`
      *,
      students!inner(id, first_name, last_name),
      growth_maps!generated_from_growthmap_id(id, title, generated_at)
    `)
    .eq('id', recommendationId)
    .single();

  if (error || !recommendation) {
    throw new AppError('Recommendation not found or access denied', 404);
  }

  res.json(recommendation);
}));

// Delete a recommendation
router.delete('/:id', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const recommendationId = Number(req.params.id);
  
  const userClient = getUserClient(req.jwt);
  
  // Get the recommendation and check access/editability
  const { data: recommendation, error: fetchError } = await userClient
    .from('recommendations')
    .select(`
      id,
      student_id,
      editable,
      students!inner(
        student_coaches!inner(coach_id)
      )
    `)
    .eq('id', recommendationId)
    .single();

  if (fetchError || !recommendation) {
    throw new AppError('Recommendation not found or access denied', 404);
  }

  if (!recommendation.editable) {
    throw new AppError('This recommendation cannot be deleted', 403);
  }

  // Check if user is a coach for this student
  const isCoach = (recommendation.students as any).student_coaches.some(
    (sc: any) => sc.coach_id === req.user.id
  );

  if (!isCoach) {
    throw new AppError('Access denied - must be a coach for this student', 403);
  }

  // Delete recommendation
  const { error } = await serviceClient
    .from('recommendations')
    .delete()
    .eq('id', recommendationId);

  if (error) {
    req.logger.error({ error, userId: req.user.id, recommendationId }, 'Failed to delete recommendation');
    throw new AppError('Failed to delete recommendation', 500);
  }

  req.logger.info({
    userId: req.user.id,
    recommendationId,
  }, 'Recommendation deleted');

  res.status(204).send();
}));

export default router;
