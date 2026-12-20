
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function InvitationCallbackPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [message, setMessage] = useState("Verifying your invitation...");
  const [error, setError] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    async function handleInvitation() {
      const hash = window.location.hash;

      const params = new URLSearchParams(
        hash.startsWith("#") ? hash.slice(1) : hash
      );

      const accessToken = params.get("access_token");
      const refreshToken = params.get("refresh_token");
      const invitationType = params.get("type");
      const authError =
        params.get("error_description") ||
        params.get("error");

      // Remove tokens from the browser address bar
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search
      );

      if (authError) {
        setError(decodeURIComponent(authError.replace(/\+/g, " ")));
        return;
      }

      if (
        !accessToken ||
        !refreshToken ||
        invitationType !== "invite"
      ) {
        setError(
          "Invalid or expired invitation link. Please request a new invitation."
        );
        return;
      }

      const { error: sessionError } =
        await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });

      if (sessionError) {
        setError(sessionError.message);
        return;
      }

      setMessage("Invitation accepted. Redirecting...");

      router.replace("/set-password");
      router.refresh();
    }

    handleInvitation().catch(() => {
      setError("Something went wrong while accepting your invitation.");
    });
  }, [router, supabase]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f7f5] px-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
        {error ? (
          <>
            <h1 className="text-xl font-semibold text-gray-900">
              Invitation could not be accepted
            </h1>
            <p className="mt-3 text-sm text-red-600">
              {error}
            </p>
            <a
              href="/login"
              className="mt-6 inline-block rounded-xl bg-gray-900 px-5 py-3 text-sm font-medium text-white hover:bg-gray-700"
            >
              Go to login
            </a>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold text-gray-900">
              Accepting invitation
            </h1>
            <p className="mt-3 text-sm text-gray-500">
              {message}
            </p>
          </>
        )}
      </div>
    </main>
  );
}
