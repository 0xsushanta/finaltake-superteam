import { APIError } from "better-auth/api";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export async function getEntrySession() {
  try {
    return await auth.api.getSession({ headers: await headers() });
  } catch (error) {
    // Keep public entry pages available when Better Auth cannot read a session.
    if (
      error instanceof APIError &&
      error.body?.code === "FAILED_TO_GET_SESSION"
    ) {
      return null;
    }
    throw error;
  }
}
