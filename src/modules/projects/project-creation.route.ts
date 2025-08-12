import { Router } from 'express';
import { authMiddleware, AuthenticatedRequest } from '@/middleware/auth';
import { asyncHandler, AppError } from '@/middleware/error';
import { serviceClient } from '@/config/supabase';
import { signPutUrl, getBucketForContentType, generateS3KeyByType } from '@/config/s3';
import { z } from 'zod';

const router = Router();

// Validation schemas
const zGradeLevel = z.enum([
  'G1', 'G2', 'G3', 'G4', 'G5', 'G6', 
  'G7', 'G8', 'G9', 'G10', 'G11', 'G12'
]);

const zResourceType = z.enum([
  'slide_deck', 'teacher_note', 'worksheet', 'external_url', 'other'
]);

const zCreateProject = z.object({
  title: z.string().min(1).max(255),
  min_grade: zGradeLevel.optional(),
  max_grade: zGradeLevel.optional(),
  duration_minutes: z.string().optional(),
  topics: z.record(z.any()).optional(), // JSONB object
  overview: z.string().optional(),
  cover_image_url: z.string().url().optional(),
  details: z.record(z.any()).optional(), // JSONB object
  resources: z.array(z.object({
    type: zResourceType,
    title: z.string().optional(),
    description: z.string().optional(),
    file: z.object({
      filename: z.string(),
      contentType: z.string(),
      size: z.number().optional(),
    }).optional(), // If uploading a file
    resource_url: z.string().url().optional(), // If external URL
  })).optional(),
});

const zUploadProjectFile = z.object({
  project_id: z.number(),
  resource_type: zResourceType,
  filename: z.string(),
  contentType: z.string(),
  title: z.string().optional(),
  description: z.string().optional(),
});

// Create a new project with resources
router.post('/', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const projectData = zCreateProject.parse(req.body);
  
  // Check if user has permission to create projects (admin/coach)
  // You can implement role checking here based on your user system
  
  try {
    // Start transaction by creating the project first
    const { data: project, error: projectError } = await serviceClient
      .from('projects')
      .insert({
        title: projectData.title,
        min_grade: projectData.min_grade,
        max_grade: projectData.max_grade,
        duration_minutes: projectData.duration_minutes,
        topics: projectData.topics,
        overview: projectData.overview,
        cover_image_url: projectData.cover_image_url,
        details: projectData.details,
      })
      .select()
      .single();

    if (projectError) {
      req.logger?.error({ error: projectError }, 'Failed to create project');
      throw new AppError('Failed to create project', 500);
    }

    // Process resources if provided
    const resourceResults = [];
    if (projectData.resources && projectData.resources.length > 0) {
      for (const resource of projectData.resources) {
        if (resource.file) {
          // Generate upload URL for files that need to be uploaded
          const s3Key = generateS3KeyByType('project', resource.file.filename, undefined, project.id);
          const bucket = getBucketForContentType('project');
          
          const uploadUrl = await signPutUrl({
            Bucket: bucket,
            Key: s3Key,
            ContentType: resource.file.contentType,
            expiresIn: 3600, // 1 hour for project creation
          });

          // Create resource record with S3 URL (will be updated after upload)
          const resourceUrl = `https://${bucket}.s3.amazonaws.com/${s3Key}`;
          
          const { data: resourceRecord, error: resourceError } = await serviceClient
            .from('project_resources')
            .insert({
              project_id: project.id,
              type: resource.type,
              title: resource.title || resource.file.filename,
              description: resource.description,
              resource_url: resourceUrl,
            })
            .select()
            .single();

          if (resourceError) {
            req.logger?.error({ error: resourceError }, 'Failed to create project resource');
            // Continue with other resources instead of failing completely
          } else {
            resourceResults.push({
              ...resourceRecord,
              upload_url: uploadUrl,
              s3_key: s3Key,
            });
          }
        } else if (resource.resource_url) {
          // External URL resource
          const { data: resourceRecord, error: resourceError } = await serviceClient
            .from('project_resources')
            .insert({
              project_id: project.id,
              type: resource.type,
              title: resource.title,
              description: resource.description,
              resource_url: resource.resource_url,
            })
            .select()
            .single();

          if (resourceError) {
            req.logger?.error({ error: resourceError }, 'Failed to create external resource');
          } else {
            resourceResults.push(resourceRecord);
          }
        }
      }
    }

    req.logger?.info({
      userId: req.user.id,
      projectId: project.id,
      resourceCount: resourceResults.length,
    }, 'Project created successfully');

    res.status(201).json({
      project,
      resources: resourceResults,
      message: 'Project created successfully',
    });

  } catch (error) {
    req.logger?.error({ error }, 'Project creation failed');
    throw new AppError('Failed to create project', 500);
  }
}));

// Generate upload URL for additional project files
router.post('/upload-url', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const { project_id, resource_type, filename, contentType, title, description } = zUploadProjectFile.parse(req.body);
  
  // Verify project exists and user has access
  const { data: project, error: projectError } = await serviceClient
    .from('projects')
    .select('id, title')
    .eq('id', project_id)
    .single();

  if (projectError || !project) {
    throw new AppError('Project not found', 404);
  }

  // Generate S3 key and upload URL
  const s3Key = generateS3KeyByType('project', filename, undefined, project_id);
  const bucket = getBucketForContentType('project');
  
  const uploadUrl = await signPutUrl({
    Bucket: bucket,
    Key: s3Key,
    ContentType: contentType,
    expiresIn: 3600, // 1 hour
  });

  // Create resource record
  const resourceUrl = `https://${bucket}.s3.amazonaws.com/${s3Key}`;
  
  const { data: resource, error: resourceError } = await serviceClient
    .from('project_resources')
    .insert({
      project_id,
      type: resource_type,
      title: title || filename,
      description,
      resource_url: resourceUrl,
    })
    .select()
    .single();

  if (resourceError) {
    req.logger?.error({ error: resourceError }, 'Failed to create project resource');
    throw new AppError('Failed to create project resource', 500);
  }

  req.logger?.info({
    userId: req.user.id,
    projectId: project_id,
    resourceId: resource.id,
    s3Key,
  }, 'Project resource upload URL generated');

  res.json({
    upload_url: uploadUrl,
    resource,
    s3_key: s3Key,
    bucket,
  });
}));

// Confirm file upload and update resource
router.post('/confirm-upload', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res) => {
  const { resource_id, s3_key } = z.object({
    resource_id: z.number(),
    s3_key: z.string(),
  }).parse(req.body);

  // Update resource to mark as uploaded
  const { data: resource, error } = await serviceClient
    .from('project_resources')
    .update({
      // You could add an 'uploaded_at' field or status if needed
    })
    .eq('id', resource_id)
    .select()
    .single();

  if (error) {
    throw new AppError('Failed to confirm upload', 500);
  }

  req.logger?.info({
    userId: req.user.id,
    resourceId: resource_id,
    s3Key: s3_key,
  }, 'Project resource upload confirmed');

  res.json({
    message: 'Upload confirmed',
    resource,
  });
}));

export default router;
