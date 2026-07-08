import { z } from 'zod';

const envSchema = z.object({
  // Application
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3001),
  API_VERSION: z.string().default('v1'),
  APP_NAME: z.string().default('devops-ai-platform'),
  APP_URL: z.string().default('http://localhost:3001'),

  // Database
  DATABASE_URL: z.string(),

  // Redis
  REDIS_URL: z.string().default('redis://localhost:6380'),

  // Kafka
  KAFKA_BROKERS: z.string().default('localhost:9093'),
  KAFKA_CLIENT_ID: z.string().default('devops-ai-platform'),
  KAFKA_GROUP_ID: z.string().default('devops-ai-platform-group'),

  // JWT
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('24h'),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

  // Encryption
  ENCRYPTION_KEY: z.string().min(32).default('default-encryption-key-min-32-chars'),

  // CORS
  CORS_ORIGIN: z.string().default('http://localhost:3000'),

  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(900000),
  RATE_LIMIT_MAX: z.coerce.number().default(100),

  // Logging
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  // AI Service
  AI_SERVICE_URL: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),

  // Elasticsearch
  ELASTICSEARCH_URL: z.string().optional(),

  // ClickHouse
  CLICKHOUSE_URL: z.string().optional(),

  // Sentry
  SENTRY_DSN: z.string().optional(),

  // Internal API Key (for AI Service)
  INTERNAL_API_KEY: z.string().optional(),
});

const parseEnv = () => {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    console.error('❌ Invalid environment variables:');
    console.error(result.error.format());
    process.exit(1);
  }

  return result.data;
};

export const env = parseEnv();

export type Env = z.infer<typeof envSchema>;
