# CLARA - Clinical Language AI for Relevant Analytics

**GE Healthcare Precision Care Challenge 2025 Grand Finale Entry**

CLARA is an advanced AI-powered platform that revolutionizes clinical trial matching by bridging the semantic gap between clinical trial criteria and electronic medical records (EMRs).

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- npm or yarn
- Supabase account
- Google Cloud account (for Gemini API)
- Clerk account (for authentication)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd clara-app
   ```

2. **Set up environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your actual API keys and configuration
   ```

3. **Install dependencies**
   ```bash
   # Backend
   cd backend
   npm install
   cd ..
   
   # Frontend
   cd frontend
   npm install
   cd ..
   ```

4. **Set up database**
   - Create a new Supabase project
   - Run the SQL schema from `backend/src/database/schema.sql` in Supabase SQL Editor
   - Update `.env` with your Supabase credentials

5. **Start development servers**
   
   **Backend (Terminal 1):**
   ```bash
   cd backend
   npm run dev
   ```
   
   **Frontend (Terminal 2):**
   ```bash
   cd frontend
   npm run dev
   ```

6. **Access the application**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:3001
   - Health Check: http://localhost:3001/health

## 🏗️ Architecture

### Tech Stack

**Frontend:**
- React 18 + TypeScript + Vite
- Tailwind CSS + Framer Motion
- Three.js for 3D visualization
- Clerk for authentication
- TanStack Query for state management

**Backend:**
- Node.js + Express + TypeScript
- Google Gemini AI for semantic processing
- ClinicalTrials.gov API integration
- Socket.IO for real-time updates
- Comprehensive REST API

**Database:**
- Supabase (PostgreSQL)
- Vector support for embeddings
- Row Level Security (RLS)
- Real-time subscriptions

### Project Structure
```
clara-app/
├── frontend/          # React application
│   ├── src/
│   │   ├── components/   # Reusable UI components
│   │   ├── pages/        # Application pages
│   │   ├── services/     # API services
│   │   └── ...
│   └── package.json
├── backend/           # Node.js API server
│   ├── src/
│   │   ├── routes/       # API endpoints
│   │   ├── services/     # Business logic
│   │   ├── database/     # Schema and migrations
│   │   └── ...
│   └── package.json
├── .env              # Environment variables
└── README.md
```

## 🔧 Configuration

### Required Environment Variables

Create a `.env` file in the root directory with these variables:

```env
# Frontend
VITE_GEMINI_API_KEY=your_gemini_key
VITE_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_API_URL=http://localhost:3001

# Backend
NODE_ENV=development
PORT=3001
CLERK_SECRET_KEY=your_clerk_secret_key
GEMINI_API_KEY=your_gemini_api_key
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_KEY=your_supabase_service_key
SUPABASE_ANON_KEY=your_supabase_anon_key
```

### API Keys Setup

1. **Google Gemini API**: Get your API key from [Google AI Studio](https://makersuite.google.com/app/apikey)
2. **Clerk**: Create an account at [clerk.com](https://clerk.com) and get your keys
3. **Supabase**: Create a project at [supabase.com](https://supabase.com) and get your credentials

## 🎯 Features

### Core Functionality
- **AI-Powered Matching**: Semantic matching between patients and clinical trials
- **Clinical Trial Search**: Comprehensive search across ClinicalTrials.gov database
- **Patient Management**: Secure patient profile and medical history management
- **Knowledge Graph**: 3D visualization of medical relationships
- **Real-time Analytics**: Platform performance and matching insights

### AI Capabilities
- Natural language processing of clinical criteria
- Confidence scoring for patient-trial matches
- Automated eligibility assessment
- Human-readable explanations
- Semantic search and filtering

## 📊 API Documentation

### Health Check
```bash
GET /health
```

### Clinical Trials
```bash
GET /api/trials/search?q=melanoma&status=RECRUITING
GET /api/trials/{nctId}
POST /api/trials/extract-criteria
```

### Patient Management (Auth Required)
```bash
GET /api/patients
POST /api/patients
GET /api/patients/{id}
PUT /api/patients/{id}
```

### AI Processing
```bash
POST /api/ai/natural-language-query
POST /api/ai/extract-criteria
POST /api/ai/analyze-eligibility
```

### Matching Engine (Auth Required)
```bash
POST /api/matching/analyze
POST /api/matching/find-trials
GET /api/matching/history/{patientId}
```

## 🧪 Seeding Demo Data

To populate the database with sample clinical trials and knowledge graph data:

```bash
cd backend
npx tsx src/database/seed-data.ts seed
```

To clear demo data:
```bash
npx tsx src/database/seed-data.ts clear
```

## 🚦 Development

### Available Scripts

**Backend:**
- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm start` - Start production server

**Frontend:**
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build

### Testing

```bash
# Backend
cd backend
npm test

# Frontend
cd frontend
npm test
```

## 🔒 Security

- **Authentication**: Clerk-based user management
- **Authorization**: Row Level Security (RLS) in Supabase
- **Data Protection**: HIPAA-compliant data handling
- **API Security**: Rate limiting, input validation, CORS protection

## 🌐 Deployment

### Production Environment

1. **Backend Deployment** (Railway, Heroku, or similar)
2. **Frontend Deployment** (Vercel, Netlify, or similar)
3. **Database**: Supabase (Production tier)

### Environment Variables for Production
```env
NODE_ENV=production
FRONTEND_URL=https://your-frontend-domain.com
# ... other production values
```

## 🤝 Contributing

CLARA was developed for the GE Healthcare Precision Care Challenge 2025. The platform demonstrates the potential for AI to transform clinical research and improve patient outcomes.

## 📋 Problem Statement

**The Challenge**: 80% of clinical trials fail to enroll patients on time due to:
- Complex eligibility criteria in free-form language
- Inconsistent EMR data formats
- Manual screening processes
- Semantic gaps between trial language and patient data

**Our Solution**: AI-powered semantic matching that:
- Understands medical language and context
- Provides real-time eligibility assessment
- Offers confidence scoring and explanations
- Scales across healthcare institutions

## 🏆 Competition Context

**GE Healthcare Precision Care Challenge 2025**
- **Theme**: Leveraging AI for precision medicine
- **Goal**: Improve patient-trial matching efficiency
- **Innovation**: Semantic gap bridging technology
- **Impact**: Accelerate medical research and patient access

## 📞 Support

For questions about CLARA:
- **Technical Issues**: Check the troubleshooting section
- **API Documentation**: Available at `/api/docs` (when running)
- **Competition Context**: GE Healthcare Precision Care Challenge 2025

---

**CLARA** - *Empowering precision medicine through AI-driven clinical trial matching.*