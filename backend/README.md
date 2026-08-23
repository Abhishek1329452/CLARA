# CLARA Backend API

Clinical Language AI for Relevant Analytics - Backend API Server

## Overview

The CLARA backend is a Node.js/TypeScript API server that provides:

- **Clinical trial data management** via ClinicalTrials.gov API integration
- **AI-powered matching** using Google's Gemini API
- **Patient profile management** with secure authentication
- **Knowledge graph** for medical relationships
- **Real-time updates** via WebSocket connections
- **Comprehensive analytics** and statistics

## Tech Stack

- **Runtime**: Node.js 20+ with TypeScript
- **Framework**: Express.js with ES modules
- **Database**: Supabase (PostgreSQL) with vector support
- **Authentication**: Clerk
- **AI**: Google Gemini API
- **Caching**: Node-cache (in-memory)
- **Validation**: Zod
- **Real-time**: Socket.IO

## Project Structure

```
backend/
├── src/
│   ├── controllers/       # Request handlers
│   ├── database/          # Schema and migrations
│   ├── middleware/        # Auth, validation, etc.
│   ├── models/            # Data models
│   ├── routes/            # API endpoints
│   ├── services/          # Business logic
│   ├── types/             # TypeScript definitions
│   ├── utils/             # Helper functions
│   └── server.ts          # Main server file
├── dist/                  # Compiled JavaScript
├── package.json
├── tsconfig.json
└── README.md
```

## Setup Instructions

### 1. Prerequisites

- Node.js 20+
- npm or yarn
- Supabase account
- Google Cloud account (for Gemini API)
- Clerk account

### 2. Installation

```bash
cd backend
npm install
```

### 3. Environment Configuration

Copy `.env.example` to `.env` and fill in your credentials:

```env
# Database
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your_service_key
SUPABASE_ANON_KEY=your_anon_key

# Authentication
CLERK_SECRET_KEY=sk_test_your_key
CLERK_PUBLISHABLE_KEY=pk_test_your_key

# AI Services
GEMINI_API_KEY=your_gemini_api_key

# Server
NODE_ENV=development
PORT=3001
```

### 4. Database Setup

1. **Create Supabase project** at [app.supabase.com](https://app.supabase.com)
2. **Run database schema**:
   ```sql
   -- Copy and run the contents of src/database/schema.sql in Supabase SQL editor
   ```
3. **Seed sample data**:
   ```bash
   npm run seed
   ```

### 5. Start Development Server

```bash
npm run dev
```

The API will be available at `http://localhost:3001`

## API Endpoints

### Health Check
- `GET /health` - Server health status

### Clinical Trials
- `GET /api/trials/search` - Search clinical trials
- `GET /api/trials/:nctId` - Get specific trial details  
- `POST /api/trials/extract-criteria` - Extract structured criteria
- `GET /api/trials/:nctId/similar` - Find similar trials
- `GET /api/trials/categories/popular` - Get popular categories

### Patient Management
- `POST /api/patients` - Create patient profile (auth required)
- `GET /api/patients` - Get user's patients (auth required)
- `GET /api/patients/:id` - Get patient details (auth required)
- `PUT /api/patients/:id` - Update patient (auth required)
- `DELETE /api/patients/:id` - Delete patient (auth required)
- `POST /api/patients/upload` - Upload patient data (auth required)
- `GET /api/patients/:id/summary` - Get patient summary (auth required)

### Matching Engine
- `POST /api/matching/analyze` - Analyze patient-trial match (auth required)
- `POST /api/matching/find-trials` - Find matching trials (auth required)
- `GET /api/matching/history/:patientId` - Get matching history (auth required)
- `POST /api/matching/bulk-analyze` - Bulk matching analysis (auth required)
- `GET /api/matching/statistics/:patientId` - Get statistics (auth required)

### AI Processing
- `POST /api/ai/process` - Generic AI processing
- `POST /api/ai/extract-criteria` - Extract trial criteria
- `POST /api/ai/analyze-eligibility` - Analyze patient eligibility
- `POST /api/ai/natural-language-query` - Process natural language
- `POST /api/ai/generate-explanation` - Generate explanations
- `POST /api/ai/summarize-trial` - Summarize trials
- `GET /api/ai/capabilities` - Get AI capabilities

### Knowledge Graph
- `GET /api/knowledge-graph` - Get complete graph
- `GET /api/knowledge-graph/nodes/:id` - Get specific node
- `GET /api/knowledge-graph/search/:query` - Search graph
- `GET /api/knowledge-graph/path/:sourceId/:targetId` - Find path
- `GET /api/knowledge-graph/analytics` - Get graph analytics

### Statistics
- `GET /api/stats` - Overall platform statistics
- `GET /api/stats/trends` - Trending data
- `GET /api/stats/performance` - System performance
- `GET /api/stats/conditions` - Condition statistics
- `GET /api/stats/leaderboard` - Top performing entities

## Authentication

The API uses **Clerk** for authentication. Protected endpoints require:

1. **Authorization header**: `Authorization: Bearer <token>`
2. **Valid Clerk session token**
3. **User registration** in the users table

### Example Authentication Flow

```typescript
// Frontend (React)
import { useAuth } from '@clerk/clerk-react';

function ApiCall() {
  const { getToken } = useAuth();
  
  const response = await fetch('/api/patients', {
    headers: {
      'Authorization': `Bearer ${await getToken()}`
    }
  });
}
```

## AI Services

### Gemini AI Integration

The system uses Google's Gemini 1.5 Flash model for:

- **Criteria extraction** from clinical trial text
- **Patient eligibility analysis** 
- **Semantic matching** between patients and trials
- **Natural language query processing**
- **Human-readable explanations**

### Example AI Request

```javascript
POST /api/ai/extract-criteria
{
  "text": "Patients must be 18 years or older with confirmed breast cancer...",
  "trial_id": "NCT05123456"
}
```

## Database Schema

### Key Tables

- **users**: User accounts (managed by Clerk)
- **clinical_trials**: Cached trial data from ClinicalTrials.gov
- **patients**: Patient profiles with medical data
- **matching_results**: AI-powered matching results
- **knowledge_nodes**: Medical concept nodes
- **knowledge_edges**: Relationships between concepts
- **search_history**: User search analytics
- **ai_processing_logs**: AI request logs

### Relationships

```mermaid
erDiagram
    users ||--o{ patients : "has"
    patients ||--o{ matching_results : "generates"
    clinical_trials ||--o{ matching_results : "matches"
    knowledge_nodes ||--o{ knowledge_edges : "connects"
    users ||--o{ search_history : "performs"
```

## Error Handling

### Standard Error Response

```json
{
  "success": false,
  "error": "Error type",
  "message": "Detailed error message",
  "details": [
    {
      "field": "field_name",
      "message": "Field-specific error",
      "code": "validation_error"
    }
  ]
}
```

### HTTP Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request (validation errors)
- `401` - Unauthorized (auth required)
- `403` - Forbidden (access denied)
- `404` - Not Found
- `429` - Too Many Requests (rate limited)
- `500` - Internal Server Error

## Rate Limiting

- **100 requests per 15 minutes** per IP address
- **Higher limits** for authenticated users
- **Separate limits** for AI-intensive endpoints

## WebSocket Events

### Client → Server

```javascript
socket.emit('join-room', 'patient-123');
socket.emit('leave-room', 'patient-123');
```

### Server → Client

```javascript
socket.on('matching-update', (data) => {
  // New matching result available
});

socket.on('trial-update', (data) => {
  // Clinical trial updated
});
```

## Development

### Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run seed` - Seed database with sample data
- `npm run test` - Run tests (when implemented)

### Code Style

- **ESLint** configuration for TypeScript
- **Prettier** for code formatting
- **ES modules** (import/export)
- **Async/await** for promises
- **Comprehensive error handling**

### Adding New Endpoints

1. **Create route file** in `src/routes/`
2. **Add validation schema** in `src/middleware/validation.ts`
3. **Implement business logic** in `src/services/`
4. **Add types** in `src/types/index.ts`
5. **Register route** in `src/server.ts`
6. **Update documentation**

## Production Deployment

### Environment Variables

```env
NODE_ENV=production
PORT=3001
SUPABASE_URL=https://your-prod-project.supabase.co
# ... other production values
```

### Build Process

```bash
npm run build
npm start
```

### Health Monitoring

- Health check endpoint: `GET /health`
- Metrics available via `/api/stats/performance`
- Error tracking via logs and monitoring tools

## Security

### Measures Implemented

- **Helmet.js** for security headers
- **CORS** configuration
- **Rate limiting** to prevent abuse
- **Input validation** with Zod
- **SQL injection prevention** via Supabase client
- **Row Level Security** (RLS) in database
- **Authentication required** for sensitive endpoints

### Data Protection

- **No sensitive data in logs**
- **Environment variables** for secrets
- **Encrypted communication** (HTTPS in production)
- **User data isolation** via RLS policies

## Monitoring and Analytics

### Built-in Analytics

- **Search history tracking**
- **AI processing metrics**
- **Matching success rates**
- **System performance monitoring**
- **User behavior analysis**

### Logging

- **Structured logging** with Winston (can be added)
- **Error tracking** and alerting
- **Performance monitoring**
- **Audit trail** for compliance

## Contributing

1. Fork the repository
2. Create a feature branch
3. Implement changes with tests
4. Update documentation
5. Submit a pull request

## Support

For issues and questions:

- **Documentation**: Check this README
- **GitHub Issues**: Report bugs and feature requests
- **API Documentation**: Available via endpoints
- **Email**: support@clara.ai (if applicable)

---

**CLARA Backend** - Empowering precision medicine through AI-driven clinical trial matching.