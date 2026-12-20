
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setLoading(true);
    setErrorMessage("");

    try {
      const supabase = createClient();

      const { error: loginError } =
        await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });

      if (loginError) {
        throw loginError;
      }

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error(
          "Login succeeded, but the session could not be verified."
        );
      }

      // Check whether the user belongs to a business.
      const { data: membership, error: membershipError } =
        await supabase
          .from("business_members")
          .select("business_id, role")
          .eq("user_id", user.id)
          .limit(1)
          .maybeSingle();

      if (membershipError) {
        throw membershipError;
      }

      // Existing business owner, manager or staff.
      if (membership) {
        router.replace("/");
        router.refresh();
        return;
      }

      // Check whether this is a newly registered business owner
      // whose business still needs to be created.
      const businessName = user.user_metadata?.business_name;
      const businessLocation = user.user_metadata?.business_location;

      if (businessName) {
        const { error: businessError } = await supabase.rpc(
          "create_business",
          {
            business_name: businessName,
            business_email: user.email ?? email,
            business_location: businessLocation ?? "",
          }
        );

        if (businessError) {
          throw businessError;
        }

        router.replace("/");
        router.refresh();
        return;
      }

      // No business membership or business registration metadata:
      // treat this as a customer account.
      router.replace("/my-cards");
      router.refresh();

    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Something went wrong.";

      setErrorMessage(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#f3f4f6",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
        color: "#171717",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "420px",
          background: "#ffffff",
          border: "1px solid #d1d5db",
          borderRadius: "16px",
          padding: "36px",
          boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
        }}
      >
        <h1 style={{ fontSize: "28px", fontWeight: 700, marginBottom: "8px" }}>
          Welcome back
        </h1>

        <p style={{ color: "#525252", marginBottom: "28px" }}>
          Sign in to manage your loyalty account.
        </p>

        <form onSubmit={handleLogin}>
          <label style={{ display: "block", marginBottom: "8px", fontWeight: 600 }}>
            Email address
          </label>

          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            style={{
              width: "100%",
              padding: "13px",
              border: "1px solid #a3a3a3",
              borderRadius: "8px",
              marginBottom: "20px",
              color: "#171717",
              background: "#ffffff",
            }}
          />

          <label style={{ display: "block", marginBottom: "8px", fontWeight: 600 }}>
            Password
          </label>

          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            style={{
              width: "100%",
              padding: "13px",
              border: "1px solid #a3a3a3",
              borderRadius: "8px",
              marginBottom: "20px",
              color: "#171717",
              background: "#ffffff",
            }}
          />

          {errorMessage && (
            <p style={{ color: "#dc2626", marginBottom: "16px", fontSize: "14px" }}>
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%",
              padding: "14px",
              background: loading ? "#525252" : "#171717",
              color: "#ffffff",
              border: "none",
              borderRadius: "8px",
              fontWeight: 600,
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            {loading ? "Logging in..." : "Log in"}
          </button>
        </form>

        <p style={{ textAlign: "center", marginTop: "24px", color: "#525252" }}>
          Don't have an account?{" "}
          <a href="/register" style={{ color: "#171717", fontWeight: 600 }}>
            Register
          </a>
        </p>
      </div>
    </main>
  );
}
