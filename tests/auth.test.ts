import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app';

// Mock Supabase client
vi.mock('../src/config/supabase', () => ({
  serviceClient: {
    auth: {
      getUser: vi.fn(),
    },
  },
  getUserClient: vi.fn(),
}));

describe('Auth Routes', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /auth/me', () => {
    it('should return 401 without auth header', async () => {
      const response = await request(app)
        .get('/auth/me')
        .expect(401);

      expect(response.body).toHaveProperty('error');
    });

    it('should return 401 with invalid token', async () => {
      const { serviceClient } = await import('../src/config/supabase');
      
      (serviceClient.auth.getUser as any).mockResolvedValue({
        data: { user: null },
        error: { message: 'Invalid token' },
      });

      const response = await request(app)
        .get('/auth/me')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(response.body).toHaveProperty('error');
    });

    it('should return user info with valid token', async () => {
      const { serviceClient } = await import('../src/config/supabase');
      
      const mockUser = {
        id: '123e4567-e89b-12d3-a456-426614174000',
        email: 'test@example.com',
      };

      (serviceClient.auth.getUser as any).mockResolvedValue({
        data: { user: mockUser },
        error: null,
      });

      const response = await request(app)
        .get('/auth/me')
        .set('Authorization', 'Bearer valid-token')
        .expect(200);

      expect(response.body).toEqual({
        id: mockUser.id,
        email: mockUser.email,
      });
    });
  });
});
