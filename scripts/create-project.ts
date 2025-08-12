#!/usr/bin/env ts-node
/**
 * Script to create a project with resources
 * Usage: npm run script:create-project
 */

import { createClient } from '@supabase/supabase-js';
import { S3Client } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import fs from 'fs/promises';
import path from 'path';

// Load environment variables
import '../src/config/env';
import { env } from '../src/config/env';
import { getBucketForContentType, generateS3KeyByType } from '../src/config/s3';

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
const s3Client = new S3Client({
  region: env.AWS_REGION,
  credentials: {
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
  },
});

interface ProjectResource {
  type: 'slide_deck' | 'teacher_note' | 'worksheet' | 'external_url' | 'other';
  title?: string;
  description?: string;
  filePath?: string; // Local file path
  externalUrl?: string; // External URL
}

interface CreateProjectData {
  title: string;
  min_grade?: string;
  max_grade?: string;
  duration_minutes?: string;
  topics?: Record<string, any>;
  overview?: string;
  cover_image_url?: string;
  details?: Record<string, any>;
  resources?: ProjectResource[];
}

async function uploadFileToS3(filePath: string, s3Key: string): Promise<string> {
  const bucket = getBucketForContentType('project');
  const fileContent = await fs.readFile(filePath);
  
  const upload = new Upload({
    client: s3Client,
    params: {
      Bucket: bucket,
      Key: s3Key,
      Body: fileContent,
      ContentType: getContentType(filePath),
    },
  });

  await upload.done();
  return `https://${bucket}.s3.amazonaws.com/${s3Key}`;
}

function getContentType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const contentTypes: Record<string, string> = {
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.ppt': 'application/vnd.ms-powerpoint',
    '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    '.txt': 'text/plain',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.mp4': 'video/mp4',
    '.zip': 'application/zip',
  };
  return contentTypes[ext] || 'application/octet-stream';
}

async function createProjectWithResources(projectData: CreateProjectData): Promise<void> {
  console.log('🚀 Creating project:', projectData.title);

  try {
    // Create the project
    const { data: project, error: projectError } = await supabase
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
      throw new Error(`Failed to create project: ${projectError.message}`);
    }

    console.log('✅ Project created with ID:', project.id);

    // Process resources
    if (projectData.resources && projectData.resources.length > 0) {
      console.log(`📁 Processing ${projectData.resources.length} resources...`);

      for (let i = 0; i < projectData.resources.length; i++) {
        const resource = projectData.resources[i];
        console.log(`   ${i + 1}. ${resource.title || 'Untitled'} (${resource.type})`);

        let resourceUrl = resource.externalUrl;

        // Upload file if it's a local file
        if (resource.filePath) {
          try {
            // Check if file exists
            await fs.access(resource.filePath);
            
            const filename = path.basename(resource.filePath);
            const s3Key = generateS3KeyByType('project', filename, undefined, project.id);
            
            console.log(`     📤 Uploading to S3: ${s3Key}`);
            resourceUrl = await uploadFileToS3(resource.filePath, s3Key);
            console.log(`     ✅ Uploaded successfully`);
          } catch (fileError) {
            console.error(`     ❌ Failed to upload file: ${resource.filePath}`);
            console.error(`        Error: ${fileError}`);
            continue;
          }
        }

        // Create resource record
        const { data: resourceRecord, error: resourceError } = await supabase
          .from('project_resources')
          .insert({
            project_id: project.id,
            type: resource.type,
            title: resource.title || (resource.filePath ? path.basename(resource.filePath) : 'External Resource'),
            description: resource.description,
            resource_url: resourceUrl,
          })
          .select()
          .single();

        if (resourceError) {
          console.error(`     ❌ Failed to create resource record: ${resourceError.message}`);
        } else {
          console.log(`     ✅ Resource created with ID: ${resourceRecord.id}`);
        }
      }
    }

    console.log('🎉 Project creation completed successfully!');
    console.log(`📋 Project ID: ${project.id}`);
    console.log(`📝 Title: ${project.title}`);

  } catch (error) {
    console.error('💥 Project creation failed:', error);
    process.exit(1);
  }
}

// Example usage
async function main() {
  const sampleProject: CreateProjectData = {
    title: 'Introduction to Solar System',
    min_grade: 'G3',
    max_grade: 'G5',
    duration_minutes: '45-60 minutes',
    topics: {
      science: 'astronomy',
      skills: ['observation', 'research', 'presentation'],
      difficulty: 'beginner',
    },
    overview: 'Students will explore the planets in our solar system through interactive activities and create their own planet fact sheets.',
    details: {
      learning_objectives: [
        'Identify the 8 planets in our solar system',
        'Compare sizes and characteristics of planets',
        'Understand the concept of orbital patterns',
      ],
      materials_needed: [
        'Planet images',
        'Fact sheet templates',
        'Colored pencils',
        'Solar system poster',
      ],
      assessment_criteria: {
        knowledge: 'Can name all planets in order',
        creativity: 'Creates engaging fact sheet',
        presentation: 'Shares findings with class',
      },
    },
    resources: [
      {
        type: 'slide_deck',
        title: 'Solar System Overview Slides',
        description: 'Main presentation covering all planets',
        // filePath: './sample-files/solar-system-slides.pptx', // Uncomment if you have the file
      },
      {
        type: 'worksheet',
        title: 'Planet Fact Sheet Template',
        description: 'Template for students to fill out planet information',
        // filePath: './sample-files/planet-worksheet.pdf', // Uncomment if you have the file
      },
      {
        type: 'external_url',
        title: 'NASA Solar System Explorer',
        description: 'Interactive website for exploring planets',
        externalUrl: 'https://solarsystem.nasa.gov/planets/overview/',
      },
      {
        type: 'teacher_note',
        title: 'Lesson Plan and Tips',
        description: 'Detailed instructions for teachers',
        // filePath: './sample-files/teacher-notes.docx', // Uncomment if you have the file
      },
    ],
  };

  await createProjectWithResources(sampleProject);
}

// Run the script
if (require.main === module) {
  main().catch(console.error);
}

export { createProjectWithResources, CreateProjectData, ProjectResource };
