import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { env } from '@/config/env';
import { requestLogger } from '@/utils/logger';
import { errorHandler, notFoundHandler } from '@/middleware/error';

// Route imports
import healthRoutes from '@/modules/health/health.route';
import authRoutes from '@/modules/auth/auth.route';
import mediaRoutes from '@/modules/media/media.route';
import studentsRoutes from '@/modules/students/students.route';
import projectsRoutes from '@/modules/projects/projects.route';
import projectCreationRoutes from '@/modules/projects/project-creation.route';
import notesRoutes from '@/modules/notes/notes.route';
import growthmapsRoutes from '@/modules/growthmaps/growthmaps.route';
import recommendationsRoutes from '@/modules/recommendations/recommendations.route';

// Swagger documentation
const swaggerDocument = {
  openapi: '3.0.0',
  info: {
    title: 'AInfinite API',
    version: '1.0.0',
    description: 'Production-ready backend service for AInfinite education platform',
  },
  servers: [
    {
      url: `http://localhost:${env.PORT}`,
      description: 'Development server',
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Supabase JWT token',
      },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          error: {
            type: 'string',
            description: 'Error message',
          },
          details: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                field: { type: 'string' },
                message: { type: 'string' },
              },
            },
            description: 'Validation error details',
          },
        },
      },
      Student: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          user_id: { type: 'string', format: 'uuid' },
          first_name: { type: 'string' },
          last_name: { type: 'string' },
          age: { type: 'integer' },
          grade: { type: 'string' },
          school: { type: 'string' },
          avatar_url: { type: 'string' },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' },
        },
      },
      Note: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          student_id: { type: 'integer' },
          author_user_id: { type: 'string', format: 'uuid' },
          type: { type: 'string', enum: ['general', 'session', 'behavior', 'assessment', 'project', 'meeting'] },
          visibility: { type: 'string', enum: ['private', 'coaches_only', 'parents_and_coaches', 'org'] },
          title: { type: 'string' },
          details: { type: 'string' },
          metrics: { type: 'object' },
          created_at: { type: 'string', format: 'date-time' },
          updated_at: { type: 'string', format: 'date-time' },
        },
      },
    },
  },
  security: [
    {
      bearerAuth: [],
    },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        security: [],
        responses: {
          200: {
            description: 'Service is healthy',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    ok: { type: 'boolean' },
                    uptime: { type: 'number' },
                    version: { type: 'string' },
                    timestamp: { type: 'string', format: 'date-time' },
                    environment: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get current user',
        responses: {
          200: {
            description: 'Current user information',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    email: { type: 'string', format: 'email' },
                  },
                },
              },
            },
          },
          401: {
            description: 'Unauthorized',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/Error' },
              },
            },
          },
        },
      },
    },
  },
};

export const createApp = () => {
  const app = express();

  // Security middleware
  app.use(helmet());
  app.use(cors({
    origin: env.CORS_ORIGIN === '*' ? true : env.CORS_ORIGIN.split(','),
    credentials: true,
  }));

  // Parsing middleware
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Logging middleware
  app.use(requestLogger);

  // API Documentation
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

  // Routes
  app.use('/health', healthRoutes);
  app.use('/auth', authRoutes);
  app.use('/media', mediaRoutes);
  app.use('/students', studentsRoutes);
  app.use('/projects', projectsRoutes);
  app.use('/projects/create', projectCreationRoutes);
  app.use('/notes', notesRoutes);
  app.use('/growthmaps', growthmapsRoutes);
  app.use('/recommendations', recommendationsRoutes);

  // Error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
