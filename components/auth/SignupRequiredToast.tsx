"use client";

import { useEffect, useState } from "react";
import {
  Toast,
  ToastDescription,
  ToastRegion,
  ToastTitle,
  createToaster,
} from "@ui-sdk/react/toast";

export default function SignupRequiredToast({ invited }: { invited: boolean }) {
  const [toaster] = useState(() => createToaster());

  useEffect(() => {
    toaster.info("You need to sign up first", {
      description: invited
        ? "Your invitation is saved. Continue with Google to create your Editor account."
        : "Choose Creator or Editor, then continue with Google to create your account.",
    });
    return () => toaster.dismiss();
  }, [invited, toaster]);

  return (
    <ToastRegion toaster={toaster} side="top" align="center" aria-label="Sign-up notice" className="auth-toast-region">
      {() => (
        <Toast className="auth-toast">
          <ToastTitle className="auth-toast-title" />
          <ToastDescription className="auth-toast-description" />
        </Toast>
      )}
    </ToastRegion>
  );
}
