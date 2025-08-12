# 🚀 Local Environment Setup for Two S3 Buckets

## 📋 Prerequisites

1. **AWS Account** with S3 access
2. **Two S3 Buckets** created:
   - `your-app-media` (for photos, videos, documents)
   - `your-app-projects` (for project files, templates, resources)

## 🔧 Step 1: AWS Setup

### Create IAM Policy for Dual Buckets

Create an IAM policy with permissions for both buckets:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject",
        "s3:DeleteObject"
      ],
      "Resource": [
        "arn:aws:s3:::your-app-media/*",
        "arn:aws:s3:::your-app-projects/*"
      ]
    },
    {
      "Effect": "Allow",
      "Action": [
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::your-app-media",
        "arn:aws:s3:::your-app-projects"
      ]
    }
  ]
}
```

### Create IAM User
1. Create IAM user: `ainfinite-api-dev`
2. Attach the policy above
3. Generate access keys

## 🌐 Step 2: Environment Configuration

Copy the environment template and update with your values:

```bash
cp env.example .env
```

### Your `.env` file should look like:

```env
PORT=8080
NODE_ENV=development

# Supabase
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_DB_SCHEMA=public

# AWS S3 - DUAL BUCKETS
AWS_REGION=ca-central-1
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
S3_BUCKET_MEDIA=your-app-media
S3_BUCKET_PROJECTS=your-app-projects

# CORS
CORS_ORIGIN=http://localhost:3000,http://localhost:3001
```

## 🗂️ Step 3: S3 Bucket Structure

### Media Bucket (`your-app-media`)
```
your-app-media/
├── media/
│   └── students/
│       └── {studentId}/
│           ├── photos/
│           ├── videos/
│           └── documents/
└── avatars/
```

### Projects Bucket (`your-app-projects`)
```
your-app-projects/
├── projects/
│   ├── {projectId}/
│   │   ├── templates/
│   │   ├── resources/
│   │   └── examples/
│   └── students/
│       └── {studentId}/
│           └── submissions/
└── templates/
```

## 🔧 Step 4: Test Your Configuration

```bash
# Install dependencies
npm install

# Run tests to verify configuration
npm test

# Start development server
npm run dev
```

## 📡 Step 5: API Usage Examples

### Upload Student Photo (Media Bucket)
```bash
curl -X POST http://localhost:8080/media/sign-upload \
  -H "Authorization: Bearer YOUR_JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "contentType": "image/jpeg",
    "fileCategory": "media",
    "studentId": 123,
    "title": "student-photo.jpg"
  }'
```

### Upload Project Template (Projects Bucket)
```bash
curl -X POST http://localhost:8080/media/sign-upload \
  -H "Authorization: Bearer YOUR_JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "contentType": "application/pdf",
    "fileCategory": "project",
    "projectId": 456,
    "title": "project-template.pdf"
  }'
```

### Response Format
```json
{
  "url": "https://your-app-media.s3.ca-central-1.amazonaws.com/media/students/123/1703123456789-abc123.jpg?X-Amz-Algorithm=...",
  "key": "media/students/123/1703123456789-abc123.jpg",
  "bucket": "your-app-media",
  "category": "media"
}
```

## 🛡️ Step 6: Security Best Practices

### Bucket CORS Configuration

**Media Bucket CORS:**
```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedOrigins": ["http://localhost:3000", "https://your-domain.com"],
    "ExposeHeaders": ["ETag"]
  }
]
```

**Projects Bucket CORS:**
```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedOrigins": ["http://localhost:3000", "https://your-domain.com"],
    "ExposeHeaders": ["ETag"]
  }
]
```

### Bucket Lifecycle Policies

**Media Bucket (longer retention):**
```json
{
  "Rules": [
    {
      "ID": "MediaLifecycle",
      "Status": "Enabled",
      "Transitions": [
        {
          "Days": 30,
          "StorageClass": "STANDARD_IA"
        },
        {
          "Days": 90,
          "StorageClass": "GLACIER"
        }
      ]
    }
  ]
}
```

**Projects Bucket (active files):**
```json
{
  "Rules": [
    {
      "ID": "ProjectsLifecycle",
      "Status": "Enabled",
      "Transitions": [
        {
          "Days": 90,
          "StorageClass": "STANDARD_IA"
        }
      ]
    }
  ]
}
```

## 🗄️ Step 7: Database Schema Update

Update your Supabase `media_assets` table to include bucket information:

```sql
ALTER TABLE media_assets 
ADD COLUMN s3_bucket VARCHAR(255),
ADD COLUMN file_category VARCHAR(20) DEFAULT 'media';

-- Update existing records (if any)
UPDATE media_assets 
SET s3_bucket = 'your-app-media', 
    file_category = 'media' 
WHERE s3_bucket IS NULL;

-- Add index for better performance
CREATE INDEX idx_media_assets_category ON media_assets(file_category);
CREATE INDEX idx_media_assets_bucket ON media_assets(s3_bucket);
```

## 🚨 Troubleshooting

### Common Issues:

1. **"Bucket not found" error:**
   - Verify bucket names in `.env`
   - Check AWS region matches

2. **"Access denied" error:**
   - Verify IAM policy includes both buckets
   - Check access key permissions

3. **CORS errors:**
   - Update bucket CORS policies
   - Verify origin URLs

### Debug Commands:

```bash
# Test AWS credentials
aws s3 ls s3://your-app-media --profile default

# Test API health
curl http://localhost:8080/health

# Check environment variables
npm run dev | grep -E "(BUCKET|AWS)"
```

## 📊 File Organization Examples

### Media Files (Student-Focused)
- `media/students/123/photos/profile-pic.jpg`
- `media/students/123/videos/presentation.mp4`
- `media/students/123/documents/report.pdf`

### Project Files (Curriculum-Focused)
- `projects/456/templates/worksheet.pdf`
- `projects/456/resources/demo-video.mp4`
- `projects/students/123/submissions/final-project.zip`

This dual-bucket setup provides:
- **Clear separation** of content types
- **Better organization** and management
- **Flexible access policies** per bucket
- **Optimized storage costs** with different lifecycle rules

🎉 **You're all set!** Your API now supports dual S3 buckets with intelligent routing based on content type.
