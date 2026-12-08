"use client";

import { useEffect } from "react";
import { useAuthStore } from "@/stores/auth-store";

type AuthUser = {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role: string;
};

/**
 * Hydrates the client-side auth store with the session resolved on the server
 * in the (app) layout, so client components can read the signed-in user without
 * an extra request.
 */
export default function AuthProvider({
  user,
  children,
}: {
  user: AuthUser;
  children: React.ReactNode;
}) {
  useEffect(() => {
    useAuthStore.getState().setUser(user);
  }, [user]);

  return <>{children}</>;
}
