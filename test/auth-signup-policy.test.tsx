import { beforeEach, expect, test, vi } from "vitest";

const { captureAuth, oauthState } = vi.hoisted(() => ({ captureAuth: vi.fn(), oauthState: vi.fn() }));

vi.mock("better-auth", () => ({ betterAuth: captureAuth }));
vi.mock("better-auth/api", async (importOriginal) => {
  const api = await importOriginal<typeof import("better-auth/api")>();
  return { ...api, getOAuthState: oauthState };
});
vi.mock("better-auth/adapters/prisma", () => ({ prismaAdapter: () => ({}) }));
vi.mock("better-auth/next-js", () => ({ nextCookies: () => ({}) }));
vi.mock("@/lib/database", () => ({ prisma: {} }));
vi.mock("@/lib/redis", () => ({ redis: {} }));

type Config = {
  onAPIError: { errorURL: string };
  socialProviders: { google: { disableImplicitSignUp: boolean } };
  databaseHooks: { user: { create: { before: (user: { email: string }) => Promise<{ data: { email: string; role: string } }> } } };
};

beforeEach(() => { oauthState.mockReset(); });

test("Google login cannot silently register a new account", async () => {
  await import("../lib/auth");
  const config = captureAuth.mock.calls[0][0] as Config;
  expect(config.socialProviders.google.disableImplicitSignUp).toBe(true);
  expect(config.onAPIError.errorURL).toBe("/login");

  const beforeCreate = config.databaseHooks.user.create.before;
  oauthState.mockResolvedValueOnce({});
  await expect(beforeCreate({ email: "new@example.com" })).rejects.toMatchObject({ body: { code: "role_required" } });
  oauthState.mockResolvedValueOnce({ role: "ADMIN" });
  await expect(beforeCreate({ email: "new@example.com" })).rejects.toMatchObject({ body: { code: "role_required" } });
  oauthState.mockResolvedValueOnce({ role: "EDITOR" });
  await expect(beforeCreate({ email: "new@example.com" })).resolves.toEqual({ data: { email: "new@example.com", role: "EDITOR" } });
});
