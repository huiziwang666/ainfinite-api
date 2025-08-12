// Test environment setup
process.env.NODE_ENV = 'test';
process.env.PORT = '8080';
process.env.SUPABASE_URL = 'https://test.supabase.co';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';
process.env.SUPABASE_DB_SCHEMA = 'public';
process.env.AWS_REGION = 'us-east-1';
process.env.AWS_ACCESS_KEY_ID = 'test-access-key';
process.env.AWS_SECRET_ACCESS_KEY = 'test-secret-key';
process.env.S3_BUCKET_MEDIA = 'test-media-bucket';
process.env.S3_BUCKET_PROJECTS = 'test-projects-bucket';
process.env.CORS_ORIGIN = 'http://localhost:3000';
