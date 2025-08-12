import { Router } from 'express';
import { asyncHandler } from '@/middleware/error';

const router = Router();

router.get('/', asyncHandler(async (req, res) => {
  const uptime = process.uptime();
  const version = process.env.npm_package_version || '1.0.0';

  res.json({
    ok: true,
    uptime,
    version,
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
  });
}));

export default router;
