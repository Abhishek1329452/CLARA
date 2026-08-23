import { Request, Response, NextFunction } from 'express';
import { ClerkExpressRequireAuth } from '@clerk/clerk-sdk-node';

export interface AuthenticatedRequest extends Request {
  auth?: {
    userId: string;
    sessionId: string;
  };
}

export const requireAuth = ClerkExpressRequireAuth({
  onError: (error: any) => {
    console.error('Authentication error:', error);
    return { status: 401, message: 'Authentication required' };
  }
});

export const optionalAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  // For endpoints that work with or without authentication
  try {
    if (req.headers.authorization) {
      return requireAuth(req, res, next);
    }
    next();
  } catch (error) {
    next();
  }
};

export const extractUserId = (req: AuthenticatedRequest): string | null => {
  return req.auth?.userId || null;
};