import { Request, Response, NextFunction } from 'express';
import { serviceClient } from '@/config/supabase';

export interface AuthenticatedUser {
  id: string;
  email: string;
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
  jwt: string;
  logger?: any;
  requestId?: string;
}

// Auth middleware to verify Supabase JWT
export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Missing or invalid authorization header' });
      return;
    }

    const jwt = authHeader.substring(7);
    
    // Verify JWT with Supabase
    const { data: user, error } = await serviceClient.auth.getUser(jwt);
    
    if (error || !user.user) {
      (req as any).logger?.warn({ error: error?.message }, 'JWT verification failed');
      res.status(401).json({ error: 'Invalid or expired token' });
      return;
    }

    // Attach user info to request
    (req as AuthenticatedRequest).user = {
      id: user.user.id,
      email: user.user.email || '',
    };
    (req as AuthenticatedRequest).jwt = jwt;

    next();
  } catch (error) {
    (req as any).logger?.error({ error }, 'Auth middleware error');
    res.status(500).json({ error: 'Internal server error' });
  }
};

// Optional auth middleware (doesn't fail if no token)
export const optionalAuthMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next();
      return;
    }

    const jwt = authHeader.substring(7);
    
    const { data: user, error } = await serviceClient.auth.getUser(jwt);
    
    if (!error && user.user) {
      (req as AuthenticatedRequest).user = {
        id: user.user.id,
        email: user.user.email || '',
      };
      (req as AuthenticatedRequest).jwt = jwt;
    }

    next();
  } catch (error) {
    // Ignore auth errors in optional middleware
    next();
  }
};
