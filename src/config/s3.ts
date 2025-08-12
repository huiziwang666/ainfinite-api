import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from './env';

// S3 client configuration
export const s3Client = new S3Client({
  region: env.AWS_REGION,
  credentials: {
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
  },
});

// Generate pre-signed PUT URL for file upload
export const signPutUrl = async (params: {
  Bucket: string;
  Key: string;
  ContentType: string;
  expiresIn?: number;
}) => {
  const command = new PutObjectCommand({
    Bucket: params.Bucket,
    Key: params.Key,
    ContentType: params.ContentType,
  });

  return getSignedUrl(s3Client, command, {
    expiresIn: params.expiresIn || 600, // 10 minutes default
  });
};

// Generate pre-signed GET URL for file download
export const signGetUrl = async (params: {
  Bucket: string;
  Key: string;
  expiresIn?: number;
}) => {
  const command = new GetObjectCommand({
    Bucket: params.Bucket,
    Key: params.Key,
  });

  return getSignedUrl(s3Client, command, {
    expiresIn: params.expiresIn || 300, // 5 minutes default
  });
};

// Helper to generate S3 key with timestamp and random string
export const generateS3Key = (prefix: string, originalFilename: string): string => {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  const extension = originalFilename.split('.').pop();
  return `${prefix}/${timestamp}-${random}.${extension}`;
};

// Helper to get the appropriate bucket based on content type
export const getBucketForContentType = (contentType: 'media' | 'project'): string => {
  switch (contentType) {
    case 'media':
      return env.S3_BUCKET_MEDIA;
    case 'project':
      return env.S3_BUCKET_PROJECTS;
    default:
      return env.S3_BUCKET_MEDIA; // Default fallback
  }
};

// Generate S3 key with appropriate prefix based on content type
export const generateS3KeyByType = (
  contentType: 'media' | 'project',
  originalFilename: string,
  studentId?: number,
  projectId?: number
): string => {
  let prefix: string = contentType;
  
  if (contentType === 'media' && studentId) {
    prefix = `media/students/${studentId}`;
  } else if (contentType === 'project' && projectId) {
    prefix = `projects/${projectId}`;
  } else if (contentType === 'project' && studentId) {
    prefix = `projects/students/${studentId}`;
  }
  
  return generateS3Key(prefix, originalFilename);
};
