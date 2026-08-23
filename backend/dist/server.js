import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import { Server } from 'socket.io';
import http from 'http';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
// Import routes
import trialRoutes from './routes/trialRoutes.js';
import matchingRoutes from './routes/matchingRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import patientRoutes from './routes/patientRoutes.js';
import knowledgeGraphRoutes from './routes/knowledgeGraphRoutes.js';
import statsRoutes from './routes/statsRoutes.js';
import intelligentMatchingRoutes from './routes/intelligentMatchingRoutes.js';
import dataImportRoutes from './routes/dataImportRoutes.js';
import medicalReportsRoutes from './routes/medicalReports.js';
import medicalAnalysisRoutes from './routes/medicalAnalysisRoutes.js';
import improvedMedicalAnalysisRoutes from './routes/improvedMedicalAnalysisRoutes.js';
import simpleTrialSearchRoutes from './routes/simpleTrialSearch.js';
import advancedRecommendationRoutes from './routes/advancedRecommendationRoutes.js';
import enhancedUploadReports from './routes/enhancedUploadReports.js';
import pipelineReports from './routes/pipelineReports.js';
import testPipeline from './routes/testPipeline.js';
import streamlinedReports from './routes/streamlinedReports.js';
// Load environment variables
dotenv.config();
const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: process.env.NODE_ENV === 'production'
            ? process.env.FRONTEND_URL
            : ["http://localhost:5173", "http://localhost:5174"],
        methods: ["GET", "POST"]
    }
});
// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again later.'
});
// Middleware
app.use(helmet({
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: false,
}));
app.use(cors({
    origin: process.env.NODE_ENV === 'production'
        ? process.env.FRONTEND_URL
        : ["http://localhost:5173", "http://localhost:5174", "http://localhost:5175"],
    credentials: true
}));
app.use(compression());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(limiter);
// Health check endpoint
app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: '1.0.0'
    });
});
// API Routes
app.use('/api/trials', trialRoutes);
app.use('/api/matching', matchingRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/knowledge-graph', knowledgeGraphRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/intelligent-matching', intelligentMatchingRoutes);
app.use('/api/data-import', dataImportRoutes);
app.use('/api/medical-reports', medicalReportsRoutes);
app.use('/api/medical-analysis', medicalAnalysisRoutes);
app.use('/api/improved-medical-analysis', improvedMedicalAnalysisRoutes);
app.use('/api/simple-trials', simpleTrialSearchRoutes);
app.use('/api/trials', simpleTrialSearchRoutes);
app.use('/api/advanced-recommendations', advancedRecommendationRoutes);
app.use('/api/enhanced-reports', enhancedUploadReports);
app.use('/api/pipeline-reports', pipelineReports);
app.use('/api/test-pipeline', testPipeline);
app.use('/api/streamlined-reports', streamlinedReports);
// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);
    if (err.name === 'ValidationError') {
        return res.status(400).json({
            error: 'Validation Error',
            message: err.message,
            details: err.details
        });
    }
    if (err.name === 'UnauthorizedError') {
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'Invalid or missing authentication token'
        });
    }
    res.status(500).json({
        error: 'Internal Server Error',
        message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
    });
});
// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        error: 'Not Found',
        message: `Route ${req.originalUrl} not found`
    });
});
// Socket.io for real-time updates
io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    socket.on('join-room', (room) => {
        socket.join(room);
        console.log(`Client ${socket.id} joined room ${room}`);
    });
    socket.on('leave-room', (room) => {
        socket.leave(room);
        console.log(`Client ${socket.id} left room ${room}`);
    });
    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
    });
});
// Export io instance for use in other modules
export { io };
const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
    console.log(`🚀 CLARA Backend Server running on port ${PORT}`);
    console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🔗 Health check: http://localhost:${PORT}/health`);
});
