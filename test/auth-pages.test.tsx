import { render, screen } from "@testing-library/react";
import { APIError } from "better-auth/api";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test, vi } from "vitest";
import LoginForm from "../components/auth/LoginForm";
import SignupForm from "../components/auth/SignupForm";
import SignupPage from "../app/(auth)/signup/page";
import LoginPage from "../app/(auth)/login/page";
import Home from "../app/(marketing)/page";

const { signIn, redirect, getSession, requestHeaders } = vi.hoisted(() => ({
  signIn: vi.fn(),
  redirect: vi.fn(),
  getSession: vi.fn(),
  requestHeaders: new Headers(),
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: { signIn: { social: signIn } },
}));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/headers", () => ({ headers: async () => requestHeaders }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("@/components/landing/CTA", () => ({ default: () => null }));
vi.mock("@/components/landing/FAQ", () => ({ default: () => null }));
vi.mock("@/components/landing/ForTeams", () => ({ default: () => null }));
vi.mock("@/components/landing/Hero", () => ({ default: () => null }));
vi.mock("@/components/landing/LandingPricing", () => ({ default: () => null }));
vi.mock("@/components/landing/Workflow", () => ({ default: () => null }));

const agent = createAgent();

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

beforeEach(() => {
  signIn.mockReset();
  signIn.mockResolvedValue({ error: null });
  redirect.mockReset();
  redirect.mockImplementation(() => { throw new Error("NEXT_REDIRECT"); });
  getSession.mockReset();
  getSession.mockResolvedValue(null);
});

test("signed-in visitors go from entry pages to the dashboard", async () => {
  getSession.mockResolvedValue({ user: { id: "user-1" } });

  await expect(Home()).rejects.toThrow("NEXT_REDIRECT");
  await expect(LoginPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("NEXT_REDIRECT");
  await expect(SignupPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("NEXT_REDIRECT");

  expect(redirect.mock.calls).toEqual([
    ["/dashboard"],
    ["/dashboard"],
    ["/dashboard"],
  ]);
  expect(getSession).toHaveBeenCalledTimes(3);
  expect(getSession).toHaveBeenCalledWith({ headers: requestHeaders });
});

test("invited sign-up stays visible even with an existing session", async () => {
  getSession.mockResolvedValue({ user: { id: "user-1" } });

  await expect(LoginPage({ searchParams: Promise.resolve({ invite: "invite/123" }) })).rejects.toThrow("NEXT_REDIRECT");
  render(await SignupPage({ searchParams: Promise.resolve({ invite: "invite/123" }) }));

  expect(redirect).toHaveBeenCalledWith("/invite/invite%2F123?accept=1");
  expect(screen.getByRole("heading", { name: "Sign up" })).toBeTruthy();
  expect(screen.getByRole("radio", { name: /Editor/ }).getAttribute("aria-checked")).toBe("true");
  expect(getSession).toHaveBeenCalledTimes(1);
});

test("visitors without a valid session can view entry pages", async () => {
  expect(await Home()).toBeTruthy();
  render(await LoginPage({ searchParams: Promise.resolve({}) }));
  expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
  render(await SignupPage({ searchParams: Promise.resolve({}) }));
  expect(screen.getByRole("heading", { name: "Sign up" })).toBeTruthy();
  expect(redirect).not.toHaveBeenCalled();
});

test("a failed session lookup still allows sign-in and sign-up", async () => {
  getSession.mockRejectedValue(
    new APIError("INTERNAL_SERVER_ERROR", {
      code: "FAILED_TO_GET_SESSION",
      message: "Failed to get session",
    }),
  );

  render(await LoginPage({ searchParams: Promise.resolve({ invite: "token-1" }) }));
  render(await SignupPage({ searchParams: Promise.resolve({ invite: "token-1" }) }));

  expect(screen.getByRole("heading", { name: "Sign in" })).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Sign up" })).toBeTruthy();
});

test("login presents one named Google action", async () => {
  render(<LoginForm />);

  const visible = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more");
  for (const entry of visible)
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
  expect(visible.map((entry) => entry.label)).toContain("Continue with Google");

  await userEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
  expect(signIn).toHaveBeenCalledWith({
    provider: "google",
    callbackURL: "/dashboard",
    requestSignUp: false,
    errorCallbackURL: "/login",
  });
  expect(screen.getByRole("link", { name: "Privacy Policy" }).getAttribute("href")).toBe("/privacy");
});

test("signup sends the selected role through Google sign-in", async () => {
  render(<SignupForm />);

  const visible = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more");
  for (const entry of visible)
    expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy();
  expect(visible.map((entry) => entry.label)).toContain("Account role");
  expect(visible.map((entry) => entry.label)).toContain("Continue with Google");

  const editor = screen.getByRole("radio", { name: /Editor/ });
  editor.focus();
  await userEvent.keyboard(" ");
  expect(editor.getAttribute("aria-checked")).toBe("true");

  await userEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
  expect(signIn).toHaveBeenCalledWith({
    provider: "google",
    callbackURL: "/dashboard",
    requestSignUp: true,
    errorCallbackURL: "/signup",
    additionalData: { role: "EDITOR" },
  });
});

test("invited unknown login keeps the invite when sent to signup", async () => {
  render(<LoginForm inviteToken="invite/123" />);

  await userEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
  expect(signIn).toHaveBeenCalledWith({
    provider: "google",
    callbackURL: "/invite/invite%2F123?accept=1",
    requestSignUp: false,
    errorCallbackURL: "/login?invite=invite%2F123",
  });
  expect(screen.getByRole("link", { name: "Sign up" }).getAttribute("href")).toBe("/signup?invite=invite%2F123");
});

test("invited signup keeps the invitation in its error callback", async () => {
  render(<SignupForm inviteToken="invite/123" />);
  expect(screen.getByRole("radiogroup", { name: "Account role" })).toBeTruthy();
  expect(screen.getByRole("radio", { name: /Editor/ }).getAttribute("aria-checked")).toBe("true");
  expect(screen.getByRole("radio", { name: /Creator/ }).getAttribute("aria-disabled")).toBe("true");
  const visible = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== "more");
  expect(visible.map((entry) => entry.label)).toContain("Account role");
  expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toBe("/login?invite=invite%2F123");
  await userEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
  expect(signIn).toHaveBeenCalledWith({
    provider: "google",
    callbackURL: "/invite/invite%2F123?accept=1",
    requestSignUp: true,
    errorCallbackURL: "/signup?invite=invite%2F123",
    additionalData: { role: "EDITOR" },
  });
});

test("entering invite signup from ordinary signup forces the Editor role", async () => {
  const view = render(<SignupForm />);
  view.rerender(<SignupForm inviteToken="invite-1" />);
  expect(screen.getByRole("radio", { name: /Editor/ }).getAttribute("aria-checked")).toBe("true");
  await userEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
  expect(signIn).toHaveBeenCalledWith(expect.objectContaining({
    additionalData: { role: "EDITOR" },
    callbackURL: "/invite/invite-1?accept=1",
  }));
});

test("unknown Google login redirects directly to signup", async () => {
  await expect(LoginPage({ searchParams: Promise.resolve({ error: "signup_disabled" }) })).rejects.toThrow("NEXT_REDIRECT");
  expect(redirect).toHaveBeenCalledWith("/signup?error=signup_disabled");
});

test("the signup redirect keeps an editor invitation", async () => {
  await expect(LoginPage({ searchParams: Promise.resolve({ invite: "invite/123", error: "signup_disabled" }) })).rejects.toThrow("NEXT_REDIRECT");
  expect(redirect).toHaveBeenCalledWith("/signup?invite=invite%2F123&error=signup_disabled");
});

test("unknown Google login shows a sign-up toast and role selection", async () => {
  render(await SignupPage({ searchParams: Promise.resolve({ error: "signup_disabled" }) }));
  expect(await screen.findByText("You need to sign up first")).toBeTruthy();
  expect(screen.getByText("Choose Creator or Editor, then continue with Google to create your account.")).toBeTruthy();
  expect(screen.getByRole("radiogroup", { name: "Account role" })).toBeTruthy();
});

test("invited unknown login explains that the invitation is saved", async () => {
  render(await SignupPage({ searchParams: Promise.resolve({ invite: "abc", error: "signup_disabled" }) }));
  expect(await screen.findByText("Your invitation is saved. Continue with Google to create your Editor account.")).toBeTruthy();
  expect(screen.getByRole("radio", { name: /Editor/ }).getAttribute("aria-checked")).toBe("true");
});

test("other Google errors stay on login", async () => {
  render(await LoginPage({ searchParams: Promise.resolve({ error: "access_denied" }) }));
  expect(screen.getByText("Google sign-in did not finish. Please try again.")).toBeTruthy();
  expect(redirect).not.toHaveBeenCalled();
});

test("reused Google callback asks the user to retry sign-in", async () => {
  render(await LoginPage({ searchParams: Promise.resolve({ error: "state_mismatch" }) }));
  expect(screen.getByText("This Google sign-in attempt expired or was already used. Please try again.")).toBeTruthy();
  expect(redirect).not.toHaveBeenCalled();
});
