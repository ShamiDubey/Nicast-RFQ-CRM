import { z } from "zod";

const envSchema = z.object({
  // Required
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  NEXTAUTH_SECRET: z.string().min(1, "NEXTAUTH_SECRET is required"),
  NEXTAUTH_URL: z.string().optional().default("http://localhost:3000"),

  // AI Services (optional — AI features disabled without these)
  ANTHROPIC_API_KEY: z.string().optional().default(""),
  OPENAI_API_KEY: z.string().optional().default(""),

  // Email (optional)
  RESEND_API_KEY: z.string().optional().default(""),

  // Telegram (optional)
  TELEGRAM_BOT_TOKEN: z.string().optional().default(""),

  // Cloudflare R2 (optional)
  R2_ACCOUNT_ID: z.string().optional().default(""),
  R2_ACCESS_KEY_ID: z.string().optional().default(""),
  R2_SECRET_ACCESS_KEY: z.string().optional().default(""),
  R2_BUCKET_NAME: z.string().optional().default(""),

  // Gmail OAuth (optional)
  GMAIL_CLIENT_ID: z.string().optional().default(""),
  GMAIL_CLIENT_SECRET: z.string().optional().default(""),

  // Upstash Redis (optional)
  UPSTASH_REDIS_REST_URL: z.string().optional().default(""),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional().default(""),

  // Redis for BullMQ (optional)
  REDIS_URL: z.string().optional().default(""),
});

export type Env = z.infer<typeof envSchema>;

function validateEnv(): Env {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const formatted = parsed.error.flatten().fieldErrors;
    const message = Object.entries(formatted)
      .map(([key, errors]) => `  ${key}: ${errors?.join(", ")}`)
      .join("\n");

    console.error(`Environment validation warnings:\n${message}`);
    return Object.freeze(parsed.data as unknown as Env);
  }

  return Object.freeze(parsed.data);
}

export const env = validateEnv();
