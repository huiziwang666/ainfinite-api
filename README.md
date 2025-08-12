# AInfinite API

A production-ready Node.js/TypeScript backend service for the AInfinite education platform, built with Express, Supabase, and AWS S3.

## 🚀 Features

- **Authentication**: Supabase JWT verification with RLS (Row Level Security)
- **Media Management**: S3 pre-signed URLs for secure file upload/download
- **Student Management**: CRUD operations with role-based access control
- **Project Tracking**: Student project assignments and progress tracking
- **Notes System**: Rich note-taking with visibility controls
- **Growth Maps**: AI-powered growth analysis and recommendations
- **Recommendations**: Coach-editable recommendation system
- **Type Safety**: Full TypeScript implementation with Zod validation
- **Testing**: Comprehensive test suite with Vitest
- **Documentation**: OpenAPI/Swagger documentation
- **Production Ready**: Docker containerization and health checks

## 📁 Project Structure

```
/src
  /config          # Environment, Supabase, S3 configuration
  /middleware      # Auth, error handling, logging
  /utils           # Zod schemas, logger utilities
  /modules         # Feature-based route modules
    /health        # Health check endpoints
    /auth          # Authentication endpoints
    /media         # S3 media management
    /students      # Student CRUD operations
    /projects      # Project management
    /notes         # Note-taking system
    /growthmaps    # Growth map generation
    /recommendations # Recommendation system
  app.ts           # Express app configuration
  server.ts        # Server startup and lifecycle
```

## 🛠 Tech Stack

- **Runtime**: Node.js 20+ with TypeScript
- **Framework**: Express.js with async/await
- **Database**: Supabase (PostgreSQL) with RLS
- **Storage**: AWS S3 for large media files
- **Validation**: Zod schemas
- **Testing**: Vitest + Supertest
- **Documentation**: Swagger/OpenAPI
- **Logging**: Pino with structured logging
- **Containerization**: Docker with multi-stage builds

## 🚦 Quick Start

### Prerequisites

- Node.js 20+
- npm or yarn
- Supabase project with proper RLS policies
- AWS S3 bucket for media storage

### Installation

1. **Clone and install dependencies**:
   ```bash
   npm install
   ```

2. **Environment setup**:
   ```bash
   cp env.example .env
   # Edit .env with your Supabase and AWS credentials
   ```

3. **Development**:
   ```bash
   npm run dev
   ```

4. **Build for production**:
   ```bash
   npm run build
   npm start
   ```

## 📝 API Endpoints

### Authentication
- `GET /auth/me` - Get current user information

### Health & Documentation
- `GET /health` - Health check and system status
- `GET /docs` - Interactive API documentation

### Media Management
- `POST /media/sign-upload` - Generate pre-signed upload URL
- `POST /media/confirm` - Confirm upload and store metadata
- `POST /media/sign-download` - Generate pre-signed download URL

### Student Management
- `GET /students` - List accessible students
- `GET /students/:id` - Get student details

### Project Management
- `GET /projects` - List all projects
- `GET /projects/:id` - Get project details
- `GET /projects/student-projects?studentId=...` - Get student's assigned projects

### Notes System
- `POST /notes` - Create a new note
- `GET /notes?studentId=...` - Get notes for a student
- `GET /notes/:id` - Get specific note

### Growth Maps
- `POST /growthmaps/generate` - Generate growth map for student
- `GET /growthmaps/latest?studentId=...` - Get latest growth map
- `GET /growthmaps?studentId=...` - List all growth maps

### Recommendations
- `GET /recommendations?studentId=...` - Get recommendations
- `POST /recommendations` - Create recommendation (coaches only)
- `PATCH /recommendations/:id` - Update recommendation
- `DELETE /recommendations/:id` - Delete recommendation

## 🔐 Authentication & Authorization

The API uses Supabase JWT tokens for authentication:

```bash
curl -H "Authorization: Bearer <supabase-jwt>" \
     http://localhost:8080/auth/me
```

### Access Control

- **Students**: Can access their own data
- **Parents**: Can access their children's data
- **Coaches**: Can access assigned students' data
- **Admins**: Full access (service role)

Row Level Security (RLS) policies enforce these rules at the database level.

## 🧪 Testing

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run with coverage
npm test -- --coverage
```

Tests cover:
- Authentication middleware
- Media upload/download flows
- CRUD operations with access control
- Input validation

## 🐳 Docker Deployment

### Development
```bash
docker-compose up
```

### Production
```bash
docker build -t ainfinite-api .
docker run -p 8080:8080 --env-file .env ainfinite-api
```

The Docker image includes:
- Multi-stage build for optimization
- Non-root user for security
- Health checks
- Proper signal handling

## 📊 Monitoring & Logging

### Structured Logging
All requests are logged with:
- Request ID for tracing
- User ID for audit trails
- Performance metrics
- Error details

### Health Checks
- `GET /health` - Basic health status
- Docker health check every 30s
- Process uptime and version info

## 🔧 Configuration

Key environment variables:

```env
# Server
PORT=8080
NODE_ENV=production

# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# AWS S3
AWS_REGION=ca-central-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
S3_BUCKET=your-media-bucket

# Security
CORS_ORIGIN=https://your-frontend.app
```

## 🗄 Database Schema

The API expects the following Supabase tables with RLS policies:

- `profiles` - User profiles (mirrors auth.users)
- `students` - Student information
- `student_parents` - Parent-student relationships
- `student_coaches` - Coach-student assignments
- `projects` - Project templates
- `student_projects` - Project assignments
- `notes` - Student notes and observations
- `media_assets` - File metadata
- `growth_maps` - AI-generated growth analysis
- `recommendations` - Coach recommendations
- `assessments*` - Assessment data

## 🚨 Error Handling

The API provides consistent error responses:

```json
{
  "error": "Validation failed",
  "details": [
    {
      "field": "student_id",
      "message": "Required"
    }
  ]
}
```

Common status codes:
- `400` - Validation errors
- `401` - Authentication required
- `403` - Access denied
- `404` - Resource not found
- `500` - Server error

## 🔄 Development Workflow

1. **Code Quality**:
   ```bash
   npm run lint      # ESLint
   npm run format    # Prettier
   ```

2. **Type Checking**:
   ```bash
   npm run build     # TypeScript compilation
   ```

3. **Testing**:
   ```bash
   npm test          # Full test suite
   ```

## 🤝 API Design Principles

- **Security First**: JWT verification, RLS policies, input validation
- **Type Safety**: TypeScript + Zod for runtime validation
- **Performance**: Async/await, connection pooling, structured logging
- **Scalability**: Stateless design, Docker ready
- **Maintainability**: Modular architecture, comprehensive tests
- **Documentation**: OpenAPI specs, inline comments

## 📈 Growth Map Generation

The growth map system analyzes:
- Recent student notes and observations
- Completed project data
- Assessment results
- Learning patterns

*Note: Currently uses mock AI responses. Integrate with your preferred AI service.*

## 🔗 External Integrations

- **Supabase**: Authentication and database
- **AWS S3**: Large file storage
- **AI Services**: Growth analysis (configurable)

## 📄 License

MIT License - see LICENSE file for details.

---

Built with ❤️ for the AInfinite education platform
