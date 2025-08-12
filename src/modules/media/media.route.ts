import { Router } from 'express';
import { authMiddleware, AuthenticatedRequest } from '@/middleware/auth';
import { asyncHandler, AppError } from '@/middleware/error';
import { getUserClient, serviceClient } from '@/config/supabase';
import { signPutUrl, signGetUrl, getBucketForContentType, generateS3KeyByType } from '@/config/s3';
import { zFileUpload, zMediaConfirm, zMediaDownload } from '@/utils/z';

const router = Router();

// Helper function to check user access to student/project
const checkAccess = async (userClient: any, userId: string, studentId?: number, projectId?: number) => {
  if (studentId) {
    // Check if user is the student, parent, or coach
    const { data: access } = await userClient
      .from('students')
      .select(`
        id,
        user_id,
        student_parents!inner(parent_id),
        student_coaches!inner(coach_id)
      `)
      .eq('id', studentId)
      .or(`user_id.eq.${userId},student_parents.parent_id.eq.${userId},student_coaches.coach_id.eq.${userId}`)
      .single();

    if (!access) {
      throw new AppError('Access denied to this student', 403);
    }
  }

  if (projectId) {
    // Check if project exists and is accessible
    const { data: project } = await userClient
      .from('projects')
      .select('id')
      .eq('id', projectId)
      .single();

    if (!project) {
      throw new AppError('Project not found or access denied', 404);
    }
  }
};

// Generate pre-signed upload URL
router.post('/sign-upload', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const { key, contentType, fileCategory, size, projectId, studentId, title } = zFileUpload.parse(req.body);
  
  const userClient = getUserClient(req.jwt);
  
  // Check access permissions
  await checkAccess(userClient, req.user.id, studentId, projectId);
  
  // Generate S3 key if not provided
  const s3Key = key || generateS3KeyByType(fileCategory, title || 'file', studentId, projectId);
  
  // Get appropriate bucket
  const bucket = getBucketForContentType(fileCategory);
  
  // Generate pre-signed URL
  const uploadUrl = await signPutUrl({
    Bucket: bucket,
    Key: s3Key,
    ContentType: contentType,
    expiresIn: 600, // 10 minutes
  });

  req.logger.info({
    userId: req.user.id,
    s3Key,
    bucket,
    contentType,
    fileCategory,
    size,
    studentId,
    projectId,
  }, 'Generated upload URL');

  res.json({
    url: uploadUrl,
    key: s3Key,
    bucket,
    category: fileCategory,
  });
}));

// Confirm media upload and store metadata
router.post('/confirm', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const { key, fileType, fileSize, fileCategory, projectId, studentId, title } = zMediaConfirm.parse(req.body);
  
  const userClient = getUserClient(req.jwt);
  
  // Check access permissions
  await checkAccess(userClient, req.user.id, studentId, projectId);
  
  // Get the bucket that was used
  const bucket = getBucketForContentType(fileCategory);
  
  // Insert media asset record
  const { data: mediaAsset, error } = await serviceClient
    .from('media_assets')
    .insert({
      s3_key: key,
      s3_bucket: bucket,
      file_category: fileCategory,
      file_type: fileType,
      file_size: fileSize,
      title,
      student_id: studentId,
      project_id: projectId,
      uploaded_by_user_id: req.user.id,
    })
    .select()
    .single();

  if (error) {
    req.logger.error({ error }, 'Failed to insert media asset');
    throw new AppError('Failed to confirm upload', 500);
  }

  req.logger.info({
    userId: req.user.id,
    mediaAssetId: mediaAsset.id,
    s3Key: key,
    bucket,
    category: fileCategory,
  }, 'Media upload confirmed');

  res.status(201).json(mediaAsset);
}));

// Generate pre-signed download URL
router.post('/sign-download', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const { key } = zMediaDownload.parse(req.body);
  
  const userClient = getUserClient(req.jwt);
  
  // Get media asset and check access
  const { data: mediaAsset, error } = await userClient
    .from('media_assets')
    .select(`
      *,
      students!inner(
        id,
        user_id,
        student_parents!inner(parent_id),
        student_coaches!inner(coach_id)
      )
    `)
    .eq('s3_key', key)
    .single();

  if (error || !mediaAsset) {
    throw new AppError('Media not found or access denied', 404);
  }

  // Get the bucket from the media asset record
  const bucket = mediaAsset.s3_bucket || getBucketForContentType(mediaAsset.file_category || 'media');

  // Generate pre-signed download URL
  const downloadUrl = await signGetUrl({
    Bucket: bucket,
    Key: key,
    expiresIn: 300, // 5 minutes
  });

  req.logger.info({
    userId: req.user.id,
    s3Key: key,
    bucket,
    mediaAssetId: mediaAsset.id,
  }, 'Generated download URL');

  res.json({
    url: downloadUrl,
    mediaAsset: {
      id: mediaAsset.id,
      title: mediaAsset.title,
      file_type: mediaAsset.file_type,
      file_size: mediaAsset.file_size,
      file_category: mediaAsset.file_category,
      s3_bucket: bucket,
      created_at: mediaAsset.created_at,
    },
  });
}));

export default router;
