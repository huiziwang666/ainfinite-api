import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';

// Mock AWS S3
vi.mock('../src/config/s3', () => ({
  signPutUrl: vi.fn(),
  signGetUrl: vi.fn(),
  generateS3Key: vi.fn(),
}));

// Mock Supabase
vi.mock('../src/config/supabase', () => ({
  serviceClient: {
    auth: {
      getUser: vi.fn(),
    },
    from: vi.fn(() => ({
      insert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn(),
        })),
      })),
    })),
  },
  getUserClient: vi.fn(() => ({
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(),
        })),
      })),
    })),
  })),
}));

describe('Media Routes', () => {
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

  describe('POST /media/sign-upload', () => {
    it('should return 401 without auth', async () => {
      await request(app)
        .post('/media/sign-upload')
        .send({
          key: 'test-file.jpg',
          contentType: 'image/jpeg',
        })
        .expect(401);
    });

    it('should generate upload URL with valid request', async () => {
      const { signPutUrl, generateS3Key } = await import('../src/config/s3');
      const { getUserClient } = await import('../src/config/supabase');

      // Mock S3 operations
      (generateS3Key as any).mockReturnValue('media/1234567890-abc123.jpg');
      (signPutUrl as any).mockResolvedValue('https://s3.amazonaws.com/presigned-url');

      // Mock access check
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
        })),
      };
      (getUserClient as any).mockReturnValue(mockUserClient);

      const response = await request(app)
        .post('/media/sign-upload')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          contentType: 'image/jpeg',
          studentId: 1,
          title: 'test-file.jpg',
        })
        .expect(200);

      expect(response.body).toHaveProperty('url');
      expect(response.body).toHaveProperty('key');
    });

    it('should validate required fields', async () => {
      await request(app)
        .post('/media/sign-upload')
        .set('Authorization', `Bearer ${validToken}`)
        .send({})
        .expect(400);
    });
  });

  describe('POST /media/confirm', () => {
    it('should confirm upload and create media asset', async () => {
      const { getUserClient, serviceClient } = await import('../src/config/supabase');

      // Mock access check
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
        })),
      };
      (getUserClient as any).mockReturnValue(mockUserClient);

      // Mock media asset creation
      const mockMediaAsset = {
        id: 1,
        s3_key: 'media/test-file.jpg',
        file_type: 'image/jpeg',
        file_size: 1024000,
        title: 'Test File',
        student_id: 1,
        uploaded_by_user_id: mockUser.id,
        created_at: new Date().toISOString(),
      };

      (serviceClient.from as any).mockReturnValue({
        insert: vi.fn(() => ({
          select: vi.fn(() => ({
            single: vi.fn().mockResolvedValue({
              data: mockMediaAsset,
              error: null,
            }),
          })),
        })),
      });

      const response = await request(app)
        .post('/media/confirm')
        .set('Authorization', `Bearer ${validToken}`)
        .send({
          key: 'media/test-file.jpg',
          fileType: 'image/jpeg',
          fileSize: 1024000,
          title: 'Test File',
          studentId: 1,
        })
        .expect(201);

      expect(response.body).toEqual(mockMediaAsset);
    });
  });
});
