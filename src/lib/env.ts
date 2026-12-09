import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default("Gym HRMS"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(10).optional(),
});

const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(10).optional(),
});

function sanitizeEnvValue(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.includes("your-project-ref") ||
    trimmed.includes("your-supabase-")
  ) {
    return undefined;
  }
  return trimmed;
}

function resolveDefaultAppUrl(): string {
  const explicit = sanitizeEnvValue(process.env.NEXT_PUBLIC_APP_URL);
  if (explicit) return explicit;

  const vercelProd = sanitizeEnvValue(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  if (vercelProd) return `https://${vercelProd}`;

  const vercelUrl = sanitizeEnvValue(process.env.VERCEL_URL);
  if (vercelUrl) return `https://${vercelUrl}`;

  return "http://localhost:3000";
}

export function getPublicEnv() {
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_APP_URL: resolveDefaultAppUrl(),
    NEXT_PUBLIC_APP_NAME:
      sanitizeEnvValue(process.env.NEXT_PUBLIC_APP_NAME) ?? "Gym HRMS",
    NEXT_PUBLIC_SUPABASE_URL: sanitizeEnvValue(
      process.env.NEXT_PUBLIC_SUPABASE_URL
    ),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: sanitizeEnvValue(
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ),
  });

  if (!parsed.success) {
    return {
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
      NEXT_PUBLIC_APP_NAME: "Gym HRMS",
      NEXT_PUBLIC_SUPABASE_URL: undefined,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: undefined,
    };
  }

  return parsed.data;
}

export function getServerEnv() {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must never be called in browser code.");
  }

  const parsed = serverEnvSchema.safeParse({
    SUPABASE_SERVICE_ROLE_KEY: sanitizeEnvValue(
      process.env.SUPABASE_SERVICE_ROLE_KEY
    ),
  });

  return {
    ...getPublicEnv(),
    SUPABASE_SERVICE_ROLE_KEY: parsed.success
      ? parsed.data.SUPABASE_SERVICE_ROLE_KEY
      : undefined,
  };
}

export function isSupabaseConfigured(): boolean {
  const env = getPublicEnv();
  return Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function isSupabaseAdminConfigured(): boolean {
  if (typeof window !== "undefined") return false;
  const env = getServerEnv();
  return Boolean(
    env.NEXT_PUBLIC_SUPABASE_URL &&
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      env.SUPABASE_SERVICE_ROLE_KEY
  );
}
