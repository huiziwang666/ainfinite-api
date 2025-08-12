# 📚 Project Creation Guide

This guide shows you how to create educational projects with file resources using both the API endpoints and the CLI script.

## 🔧 Setup

1. **Database Schema**: Ensure your Supabase database has the required tables:
   ```sql
   -- Already provided in your schema
   CREATE TABLE public.projects (...);
   CREATE TABLE public.project_resources (...);
   ```

2. **Environment**: Make sure your `.env` has both S3 buckets configured:
   ```env
   S3_BUCKET_MEDIA=ainfinite-media
   S3_BUCKET_PROJECTS=ainfinite-projects
   ```

## 🌐 API Endpoints

### 1. Create Project with Resources

**POST** `/projects/create/`

Creates a project with optional resources (files or external URLs).

```bash
curl -X POST http://localhost:8080/projects/create/ \
  -H "Authorization: Bearer YOUR_JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Introduction to Solar System",
    "min_grade": "G3",
    "max_grade": "G5",
    "duration_minutes": "45-60 minutes",
    "topics": {
      "science": "astronomy",
      "skills": ["observation", "research"]
    },
    "overview": "Students explore planets through interactive activities",
    "details": {
      "learning_objectives": [
        "Identify the 8 planets",
        "Compare planet characteristics"
      ]
    },
    "resources": [
      {
        "type": "slide_deck",
        "title": "Solar System Slides",
        "description": "Main presentation",
        "file": {
          "filename": "solar-system.pptx",
          "contentType": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
          "size": 2048000
        }
      },
      {
        "type": "external_url",
        "title": "NASA Explorer",
        "description": "Interactive website",
        "resource_url": "https://solarsystem.nasa.gov/planets/"
      }
    ]
  }'
```

**Response:**
```json
{
  "project": {
    "id": 123,
    "title": "Introduction to Solar System",
    "created_at": "2024-01-15T10:30:00Z",
    ...
  },
  "resources": [
    {
      "id": 456,
      "project_id": 123,
      "type": "slide_deck",
      "title": "Solar System Slides",
      "resource_url": "https://ainfinite-projects.s3.amazonaws.com/projects/123/1705312200000-abc123.pptx",
      "upload_url": "https://ainfinite-projects.s3.amazonaws.com/projects/123/1705312200000-abc123.pptx?X-Amz-Algorithm=...",
      "s3_key": "projects/123/1705312200000-abc123.pptx"
    }
  ]
}
```

### 2. Upload Additional Resources

**POST** `/projects/create/upload-url`

Generate upload URL for additional project files.

```bash
curl -X POST http://localhost:8080/projects/create/upload-url \
  -H "Authorization: Bearer YOUR_JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "project_id": 123,
    "resource_type": "worksheet",
    "filename": "planet-worksheet.pdf",
    "contentType": "application/pdf",
    "title": "Planet Facts Worksheet",
    "description": "Student worksheet for recording planet information"
  }'
```

### 3. Confirm Upload

**POST** `/projects/create/confirm-upload`

Confirm that a file has been successfully uploaded.

```bash
curl -X POST http://localhost:8080/projects/create/confirm-upload \
  -H "Authorization: Bearer YOUR_JWT" \
  -H "Content-Type: application/json" \
  -d '{
    "resource_id": 456,
    "s3_key": "projects/123/1705312200000-abc123.pptx"
  }'
```

## 💻 CLI Script Usage

### Run the Sample Script

```bash
npm run script:create-project
```

This creates a sample "Solar System" project with predefined resources.

### Custom Script Usage

Create your own project by modifying the script:

```typescript
import { createProjectWithResources } from './scripts/create-project';

const myProject = {
  title: "Mathematics: Fractions Fun",
  min_grade: "G2",
  max_grade: "G4",
  duration_minutes: "30-45 minutes",
  topics: {
    subject: "mathematics",
    topic: "fractions",
    skills: ["problem_solving", "visual_learning"]
  },
  overview: "Students learn fractions through hands-on activities with pizza slices and pie charts.",
  details: {
    learning_objectives: [
      "Understand what fractions represent",
      "Identify numerator and denominator",
      "Compare simple fractions"
    ],
    materials_needed: [
      "Fraction circles",
      "Pizza fraction cutouts",
      "Worksheets"
    ]
  },
  resources: [
    {
      type: "slide_deck",
      title: "Fraction Basics Presentation",
      filePath: "./files/fractions-slides.pptx", // Local file
    },
    {
      type: "worksheet",
      title: "Pizza Fractions Activity",
      filePath: "./files/pizza-worksheet.pdf",
    },
    {
      type: "external_url",
      title: "Khan Academy Fractions",
      externalUrl: "https://www.khanacademy.org/math/arithmetic/fractions-intro",
    }
  ]
};

await createProjectWithResources(myProject);
```

## 📁 File Organization

Files are automatically organized in S3:

```
ainfinite-projects/
├── projects/
│   └── {project_id}/
│       ├── 1705312200000-abc123.pptx
│       ├── 1705312300000-def456.pdf
│       └── 1705312400000-ghi789.docx
```

## 🔍 Resource Types

| Type | Description | Use Case |
|------|-------------|----------|
| `slide_deck` | Presentation files | PowerPoint, Google Slides |
| `teacher_note` | Instructor guides | Lesson plans, teaching tips |
| `worksheet` | Student activities | PDFs, forms, templates |
| `external_url` | Web resources | Educational websites, videos |
| `other` | Miscellaneous | Any other file type |

## 📊 Complete Workflow

1. **Create Project**: Use API or script to create project with metadata
2. **Upload Files**: 
   - For API: Use the pre-signed URLs returned
   - For script: Files are uploaded automatically
3. **Confirm Uploads**: Mark resources as successfully uploaded
4. **Access Resources**: Files are available via the resource URLs

## 🛠️ Advanced Usage

### Batch Project Creation

```typescript
const projects = [
  { title: "Project 1", ... },
  { title: "Project 2", ... },
  // ...
];

for (const project of projects) {
  await createProjectWithResources(project);
  console.log(`Created: ${project.title}`);
}
```

### File Validation

The script automatically:
- ✅ Checks if local files exist
- ✅ Sets appropriate content types
- ✅ Generates unique S3 keys
- ✅ Creates database records

### Error Handling

- Missing files are skipped with warnings
- Database errors are logged but don't stop the process
- Network errors are retried automatically

## 🚀 Next Steps

1. **Customize the script** with your project data
2. **Set up file directories** for your resources
3. **Run the script** to populate your database
4. **Use the API** for dynamic project creation in your app

Happy project creating! 🎉
