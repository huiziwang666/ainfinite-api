import { Router, Response } from 'express';
import { authMiddleware, AuthenticatedRequest } from '@/middleware/auth';
import { asyncHandler } from '@/middleware/error';

const router = Router();

// Get current user info
router.get('/me', authMiddleware, asyncHandler(async (req: AuthenticatedRequest, res: Response) => {
  res.json({
    id: req.user.id,
    email: req.user.email,
  });
}));

export default router;
