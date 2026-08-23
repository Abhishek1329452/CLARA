import { ClerkExpressRequireAuth } from '@clerk/clerk-sdk-node';
export const requireAuth = ClerkExpressRequireAuth({
    onError: (error) => {
        console.error('Authentication error:', error);
        return { status: 401, message: 'Authentication required' };
    }
});
export const optionalAuth = (req, res, next) => {
    // For endpoints that work with or without authentication
    try {
        if (req.headers.authorization) {
            return requireAuth(req, res, next);
        }
        next();
    }
    catch (error) {
        next();
    }
};
export const extractUserId = (req) => {
    return req.auth?.userId || null;
};
