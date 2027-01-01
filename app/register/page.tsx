
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function RegisterPage() {
  const router = useRouter();

  const [businessName, setBusinessName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [businessLocation, setBusinessLocation] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  async function handleRegister(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");

    if (password.length < 6) {
      setErrorMessage("Your password must contain at least 6 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Your passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            business_name: businessName.trim(),
            owner_name: ownerName.trim(),
            business_location: businessLocation.trim(),
          },
        },
      });

      if (error) {
        throw error;
      }

      // If Supabase immediately creates a session,
      // create the business and its owner membership.
      if (data.session && data.user) {
        const { error: businessError } = await supabase.rpc(
          "create_business",
          {
            business_name: businessName.trim(),
            business_email: email.trim(),
            business_location: businessLocation.trim(),
          }
        );

        if (businessError) {
          throw businessError;
        }

        router.replace("/");
        router.refresh();
        return;
      }

      // If email confirmation is enabled, the user
      // must verify their email before logging in.
      setSuccessMessage(
        "Your account has been created! Please check your email and confirm your address. After confirmation, your business will be created automatically."
      );

      setPassword("");
      setConfirmPassword("");
      setLoading(false);

    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Something went wrong during registration.";

      setErrorMessage(message);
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
          maxWidth: "460px",
          background: "#ffffff",
          border: "1px solid #d1d5db",
          borderRadius: "16px",
          padding: "36px",
          boxShadow: "0 10px 30px rgba(0,0,0,0.06)",
        }}
      >
        <h1
          style={{
            fontSize: "28px",
            fontWeight: 700,
            marginBottom: "8px",
          }}
        >
          Create your account
        </h1>

        <p style={{ color: "#525252", marginBottom: "28px" }}>
          Start managing your business loyalty program.
        </p>

        <form onSubmit={handleRegister}>
          <div style={{ marginBottom: "18px" }}>
            <label style={labelStyle}>
              Business name
            </label>
            <input
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="Your business name"
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: "18px" }}>
            <label style={labelStyle}>
              Owner's name
            </label>
            <input
              type="text"
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Your full name"
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: "18px" }}>
            <label style={labelStyle}>
              Business location
            </label>
            <input
              type="text"
              required
              value={businessLocation}
              onChange={(e) => setBusinessLocation(e.target.value)}
              placeholder="e.g. Chania, Greece"
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: "18px" }}>
            <label style={labelStyle}>
              Email address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: "18px" }}>
            <label style={labelStyle}>
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: "22px" }}>
            <label style={labelStyle}>
              Confirm password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Enter your password again"
              style={inputStyle}
            />
          </div>

          {errorMessage && (
            <p
              style={{
                color: "#dc2626",
                background: "#fef2f2",
                border: "1px solid #fecaca",
                padding: "12px",
                borderRadius: "8px",
                fontSize: "14px",
                marginBottom: "18px",
              }}
            >
              {errorMessage}
            </p>
          )}

          {successMessage && (
            <p
              style={{
                color: "#166534",
                background: "#f0fdf4",
                border: "1px solid #bbf7d0",
                padding: "12px",
                borderRadius: "8px",
                fontSize: "14px",
                marginBottom: "18px",
              }}
            >
              {successMessage}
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
              fontSize: "15px",
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p
          style={{
            textAlign: "center",
            marginTop: "24px",
            color: "#525252",
          }}
        >
          Already have an account?{" "}
          <a
            href="/login"
            style={{
              color: "#171717",
              fontWeight: 600,
              textDecoration: "underline",
            }}
          >
            Log in
          </a>
        </p>
      </div>
    </main>
  );
}

const labelStyle = {
  display: "block",
  marginBottom: "8px",
  fontWeight: 600,
  fontSize: "14px",
  color: "#262626",
};

const inputStyle = {
  width: "100%",
  padding: "13px",
  border: "1px solid #a3a3a3",
  borderRadius: "8px",
  color: "#171717",
  background: "#ffffff",
  fontSize: "14px",
  outline: "none",
};
