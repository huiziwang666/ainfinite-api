import { Router } from 'express';
import { authMiddleware, AuthenticatedRequest } from '@/middleware/auth';
import { asyncHandler, AppError } from '@/middleware/error';
import { getUserClient, serviceClient } from '@/config/supabase';
import { zGenerateGrowthMap, zStudentQuery } from '@/utils/z';

const router = Router();

// Generate growth map for a student
router.post('/generate', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const { studentId, periodStart, periodEnd } = zGenerateGrowthMap.parse(req.body);
  
  const userClient = getUserClient(req.jwt);
  
  // Check access to student
  const { data: student, error: studentError } = await userClient
    .from('students')
    .select('id, first_name, last_name')
    .eq('id', studentId)
    .single();

  if (studentError || !student) {
    throw new AppError('Student not found or access denied', 404);
  }

  // Use service client for comprehensive data gathering
  const [notesResult, assessmentsResult, projectsResult] = await Promise.all([
    // Get recent notes
    serviceClient
      .from('notes')
      .select('type, details, metrics, created_at')
      .eq('student_id', studentId)
      .order('created_at', { ascending: false })
      .limit(20),
    
    // Get latest assessments
    serviceClient
      .from('assessments')
      .select('status, summary, submitted_at')
      .eq('student_id', studentId)
      .eq('status', 'submitted')
      .order('submitted_at', { ascending: false })
      .limit(5),
    
    // Get recent projects
    serviceClient
      .from('student_projects')
      .select(`
        status,
        completed_at,
        projects!inner(title, topics)
      `)
      .eq('student_id', studentId)
      .order('created_at', { ascending: false })
      .limit(10),
  ]);

  // Build feature inputs for AI model
  const inputs = {
    student: {
      id: studentId,
      name: `${student.first_name} ${student.last_name}`.trim(),
    },
    period: {
      start: periodStart,
      end: periodEnd,
    },
    notes: {
      count: notesResult.data?.length || 0,
      types: notesResult.data?.reduce((acc: any, note: any) => {
        acc[note.type] = (acc[note.type] || 0) + 1;
        return acc;
      }, {}),
      recent: notesResult.data?.slice(0, 5).map((note: any) => ({
        type: note.type,
        summary: note.details?.substring(0, 100),
        date: note.created_at,
      })),
    },
    assessments: {
      count: assessmentsResult.data?.length || 0,
      latest: assessmentsResult.data?.[0]?.summary,
    },
    projects: {
      completed: projectsResult.data?.filter((p: any) => p.status === 'done').length || 0,
      inProgress: projectsResult.data?.filter((p: any) => p.status === 'in_progress').length || 0,
      topics: projectsResult.data?.reduce((acc: any, project: any) => {
        if (project.projects?.topics) {
          Object.keys(project.projects.topics).forEach(topic => {
            acc[topic] = (acc[topic] || 0) + 1;
          });
        }
        return acc;
      }, {}),
    },
  };

  // TODO: Replace with actual AI model call
  // For now, generate mock content
  const mockContent = {
    summary: `Growth analysis for ${inputs.student.name}`,
    sections: [
      {
        title: 'Academic Progress',
        insights: [
          `Completed ${inputs.projects.completed} projects this period`,
          'Showing consistent engagement in STEM activities',
          'Strong performance in creative problem-solving tasks'
        ],
        recommendations: [
          'Continue with hands-on learning approaches',
          'Introduce more challenging computational thinking exercises'
        ]
      },
      {
        title: 'Social-Emotional Development',
        insights: [
          'Demonstrates collaborative skills in group projects',
          'Shows increasing confidence in presenting ideas'
        ],
        recommendations: [
          'Provide leadership opportunities',
          'Focus on public speaking skills development'
        ]
      },
      {
        title: 'Areas for Growth',
        insights: [
          'Could benefit from more structured time management',
          'Shows potential for advanced mathematical concepts'
        ],
        recommendations: [
          'Introduce project planning tools',
          'Consider accelerated math curriculum'
        ]
      }
    ],
    metrics: {
      engagement_score: 8.5,
      growth_rate: 'accelerating',
      confidence_level: 'high',
    }
  };

  // Store growth map
  const { data: growthMap, error } = await serviceClient
    .from('growth_maps')
    .insert({
      student_id: studentId,
      title: `Growth Map - ${new Date().toLocaleDateString()}`,
      model_name: 'growth-analyzer-v1',
      model_version: '1.0.0',
      period_start: periodStart,
      period_end: periodEnd,
      visibility: 'parents_and_coaches',
      content: mockContent,
      inputs,
      generated_by_user_id: req.user.id,
    })
    .select()
    .single();

  if (error) {
    req.logger.error({ error, userId: req.user.id, studentId }, 'Failed to create growth map');
    throw new AppError('Failed to generate growth map', 500);
  }

  req.logger.info({
    userId: req.user.id,
    studentId,
    growthMapId: growthMap.id,
  }, 'Growth map generated');

  res.status(201).json(growthMap);
}));

// Get latest growth map for a student
router.get('/latest', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const { studentId } = zStudentQuery.parse(req.query);
  
  const userClient = getUserClient(req.jwt);
  
  const { data: growthMap, error } = await userClient
    .from('growth_maps')
    .select(`
      id,
      title,
      model_name,
      model_version,
      period_start,
      period_end,
      visibility,
      content,
      generated_at,
      profiles!generated_by_user_id(email, first_name, last_name)
    `)
    .eq('student_id', studentId)
    .order('generated_at', { ascending: false })
    .limit(1)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      // No growth map found
      res.json(null);
      return;
    }
    req.logger.error({ error, userId: req.user.id, studentId }, 'Failed to fetch growth map');
    throw new AppError('Failed to fetch growth map', 500);
  }

  res.json(growthMap);
}));

// Get all growth maps for a student
router.get('/', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const { studentId } = zStudentQuery.parse(req.query);
  
  const userClient = getUserClient(req.jwt);
  
  const { data: growthMaps, error } = await userClient
    .from('growth_maps')
    .select(`
      id,
      title,
      model_name,
      model_version,
      period_start,
      period_end,
      visibility,
      generated_at,
      profiles!generated_by_user_id(email, first_name, last_name)
    `)
    .eq('student_id', studentId)
    .order('generated_at', { ascending: false });

  if (error) {
    req.logger.error({ error, userId: req.user.id, studentId }, 'Failed to fetch growth maps');
    throw new AppError('Failed to fetch growth maps', 500);
  }

  res.json(growthMaps || []);
}));

export default router;
