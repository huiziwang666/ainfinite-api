import { Router } from 'express';
import { authMiddleware, AuthenticatedRequest } from '@/middleware/auth';
import { asyncHandler, AppError } from '@/middleware/error';
import { getUserClient, serviceClient } from '@/config/supabase';
import { zCreateNote, zStudentQuery } from '@/utils/z';

const router = Router();

// Create a new note
router.post('/', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const noteData = zCreateNote.parse(req.body);
  
  const userClient = getUserClient(req.jwt);
  
  // First check if user has access to the student
  const { data: student, error: studentError } = await userClient
    .from('students')
    .select('id')
    .eq('id', noteData.student_id)
    .single();

  if (studentError || !student) {
    throw new AppError('Student not found or access denied', 404);
  }

  // Create note with user as author
  const { data: note, error } = await userClient
    .from('notes')
    .insert({
      ...noteData,
      author_user_id: req.user.id,
    })
    .select()
    .single();

  if (error) {
    req.logger.error({ error, userId: req.user.id, noteData }, 'Failed to create note');
    throw new AppError('Failed to create note', 500);
  }

  req.logger.info({
    userId: req.user.id,
    noteId: note.id,
    studentId: noteData.student_id,
    type: noteData.type,
  }, 'Note created');

  res.status(201).json(note);
}));

// Get notes for a student
router.get('/', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const { studentId } = zStudentQuery.parse(req.query);
  
  const userClient = getUserClient(req.jwt);
  
  // Query notes with RLS enforcement
  const { data: notes, error } = await userClient
    .from('notes')
    .select(`
      id,
      student_id,
      type,
      visibility,
      title,
      details,
      metrics,
      created_at,
      updated_at,
      profiles!author_user_id(email, first_name, last_name)
    `)
    .eq('student_id', studentId)
    .order('created_at', { ascending: false });

  if (error) {
    req.logger.error({ error, userId: req.user.id, studentId }, 'Failed to fetch notes');
    throw new AppError('Failed to fetch notes', 500);
  }

  res.json(notes || []);
}));

// Get note by ID
router.get('/:id', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const noteId = Number(req.params.id);
  
  const userClient = getUserClient(req.jwt);
  
  const { data: note, error } = await userClient
    .from('notes')
    .select(`
      *,
      profiles!author_user_id(email, first_name, last_name),
      students!inner(id, first_name, last_name)
    `)
    .eq('id', noteId)
    .single();

  if (error || !note) {
    throw new AppError('Note not found or access denied', 404);
  }

  res.json(note);
}));

export default router;
