import { betterAuth } from "better-auth";
import { APIError, getOAuthState } from "better-auth/api";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/database";
import { redis } from "@/lib/redis";

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  basePath: "/api/auth",
  secret: process.env.BETTER_AUTH_SECRET,
  onAPIError: {
    errorURL: "/login",
  },
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  secondaryStorage: {
    get: async (key) => {
      const value = await redis.get(key);
      return value
        ? typeof value === "string"
          ? value
          : JSON.stringify(value)
        : null;
    },
    set: async (key, value, ttl) => {
      if (ttl) {
        await redis.set(key, value, { ex: ttl });
      } else {
        await redis.set(key, value);
      }
    },
    delete: async (key) => {
      await redis.del(key);
    },
    getAndDelete: async (key) => {
      const value = await redis.get(key);
      if (value !== null) await redis.del(key);
      return value
        ? typeof value === "string"
          ? value
          : JSON.stringify(value)
        : null;
    },
    increment: async (key, ttl) => {
      const exists = await redis.exists(key);
      const value = await redis.incr(key);
      if (!exists) await redis.expire(key, ttl);
      return value;
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    cookieCache: {
      enabled: true,
      maxAge: 60 * 5,
      strategy: "jwt",
    },
    storeSessionInDatabase: true,
  },
  rateLimit: {
    storage: "secondary-storage",
    window: 60,
    max: 20,
  },
  emailAndPassword: { enabled: false },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      disableImplicitSignUp: true,
      accessType: "offline",
      prompt: "select_account consent",
      scope: [
        "openid",
        "email",
        "profile",
        "https://www.googleapis.com/auth/youtube.upload",
        "https://www.googleapis.com/auth/youtube",
      ],
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: true,
        defaultValue: "YOUTUBER",
        input: true,
      },
    },
  },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const state = await getOAuthState();
          const requestedRole = state?.role;
          if (requestedRole !== "YOUTUBER" && requestedRole !== "EDITOR")
            throw new APIError("BAD_REQUEST", {
              code: "role_required",
              message: "Choose Creator or Editor before creating an account.",
            });

          return { data: { ...user, role: requestedRole } };
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;

export type SessionUser = Session["user"] & { role: string };
