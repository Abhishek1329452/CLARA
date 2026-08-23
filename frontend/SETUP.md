# CLARA Frontend Setup

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start development server:**
   ```bash
   npm run dev
   ```

3. **Open in browser:**
   - Local: http://localhost:5174/ (or next available port)

## Configuration

### Environment Variables (.env)
- `VITE_API_URL`: Backend API endpoint (default: http://localhost:3001)
- `VITE_CLERK_PUBLISHABLE_KEY`: Optional Clerk auth key for user authentication

### Authentication (Optional)
The app works without authentication by default. To enable Clerk authentication:
1. Sign up at https://dashboard.clerk.dev/
2. Get your publishable key
3. Add it to `.env` as `VITE_CLERK_PUBLISHABLE_KEY`

### Backend Integration
- API calls are configured to work with the backend at `localhost:3001`
- Authentication is optional and gracefully handled when unavailable
- All pages work independently without requiring backend connection

## Features
- ✅ Clinical trials search and visualization
- ✅ Patient management interface (placeholder)
- ✅ AI-powered matching interface (placeholder)
- ✅ Interactive knowledge graph (placeholder)
- ✅ Analytics dashboard (placeholder)
- ✅ Responsive design with Tailwind CSS
- ✅ Error boundaries and safe context handling
- ✅ Hot module reloading for development

## Troubleshooting
- **Context errors**: The app gracefully handles missing authentication contexts
- **API errors**: Backend API calls will fail gracefully if backend is not running
- **Port conflicts**: Vite will automatically find the next available port

## Development Commands
```bash
npm run dev     # Start development server
npm run build   # Build for production
npm run preview # Preview production build
npm run lint    # Run ESLint
```