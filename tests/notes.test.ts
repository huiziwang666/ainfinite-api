import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';

// Mock Supabase
vi.mock('../src/config/supabase', () => ({
  serviceClient: {
    auth: {
      getUser: vi.fn(),
    },
  },
  getUserClient: vi.fn(),
}));

describe('Notes Routes', () => {
  const app = createApp();
  const validToken = 'valid-jwt-token';
  const mockUser = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    email: 'test@example.com',
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    
    // Mock successful auth
    const { serviceClient } = await import('../src/config/supabase');
    (serviceClient.auth.getUser as any).mockResolvedValue({
      data: { user: mockUser },
      error: null,
    });
  });

  describe('POST /notes', () => {
    it('should require authentication', async () => {
      await request(app)
        .post('/notes')
        .send({
          student_id: 1,
          type: 'session',
          title: 'Test Note',
          details: 'Test details',
        })
        .expect(401);
    });

    it('should create note with valid data', async () => {
      const { getUserClient } = await import('../src/config/supabase');

      const mockNote = {
        id: 1,
        student_id: 1,
        author_user_id: mockUser.id,
        type: 'session',
        title: 'Test Note',
        details: 'Test details',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const mockUserClient = {
        from: vi.fn(() => ({
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({
                data: { id: 1 },
                error: null,
              }),
            })),
          })),
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({
                data: mockNote,
                error: null,
              }),
            })),
          })),
        })),
      };

      (getUserClient as any).mockReturnValue(mockUserClient);

      const response = await request(app)
        .post('/notes')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          student_id: 1,
          type: 'session',
          title: 'Test Note',
          details: 'Test details',
        })
        .expect(201);

      expect(response.body).toEqual(mockNote);
    });

    it('should reject access to unauthorized student', async () => {
      const { getUserClient } = await import('../src/config/supabase');

      const mockUserClient = {
        from: vi.fn(() => ({
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({
                data: null,
                error: { message: 'Student not found' },
              }),
            })),
          })),
        })),
      };

      (getUserClient as any).mockReturnValue(mockUserClient);

      await request(app)
        .post('/notes')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          student_id: 999,
          type: 'session',
          title: 'Test Note',
        })
        .expect(404);
    });

    it('should validate note data', async () => {
      await request(app)
        .post('/notes')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          // Missing required student_id
          type: 'session',
          title: 'Test Note',
        })
        .expect(400);
    });
  });

  describe('GET /notes', () => {
    it('should fetch notes for student', async () => {
      const { getUserClient } = await import('../src/config/supabase');

      const mockNotes = [
        {
          id: 1,
          student_id: 1,
          type: 'session',
          title: 'Note 1',
          created_at: new Date().toISOString(),
        },
        {
          id: 2,
          student_id: 1,
          type: 'behavior',
          title: 'Note 2',
          created_at: new Date().toISOString(),
        },
      ];

      const mockUserClient = {
        from: vi.fn(() => ({
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              order: vi.fn().mockResolvedValue({
                data: mockNotes,
                error: null,
              }),
            })),
          })),
        })),
      };

      (getUserClient as any).mockReturnValue(mockUserClient);

      const response = await request(app)
        .get('/notes')
        .set('Authorization', `Bearer ${validToken}`)
        .query({ studentId: 1 })
        .expect(200);

      expect(response.body).toEqual(mockNotes);
    });

    it('should require studentId parameter', async () => {
      await request(app)
        .get('/notes')
        .set('Authorization', `Bearer ${validToken}`)
        .expect(400);
    });
  });
});
