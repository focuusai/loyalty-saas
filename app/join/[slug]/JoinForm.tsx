
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type JoinFormProps = {
  slug: string;
  businessName: string;
};

export default function JoinForm({
  slug,
  businessName,
}: JoinFormProps) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());

  const [mode, setMode] = useState<"register" | "login">("register");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function createMembership(user: {
    id: string;
    email?: string;
    user_metadata?: { full_name?: string };
  }) {
    const customerName =
      fullName.trim() || user.user_metadata?.full_name || "";

    if (customerName.length < 2) {
      setError(
        "Your account does not have a name. Please contact the business."
      );
      return;
    }

    const { error: joinError } = await supabase.rpc("join_business", {
      p_slug: slug,
      p_full_name: customerName,
      p_phone: null,
    });

    if (joinError) {
      setError(joinError.message);
      return;
    }

    router.replace("/my-cards");
    router.refresh();
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setMessage("");
    setLoading(true);

    try {
      const normalizedEmail = email.trim().toLowerCase();

      if (mode === "register") {
        if (fullName.trim().length < 2) {
          setError("Please enter your full name.");
          return;
        }

        if (password.length < 8) {
          setError("Your password must contain at least 8 characters.");
          return;
        }

        const { data, error: signUpError } =
          await supabase.auth.signUp({
            email: normalizedEmail,
            password,
            options: {
              data: {
                full_name: fullName.trim(),
              },
            },
          });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (!data.session || !data.user) {
          setMessage(
            "Your account has been created. Please check your email to confirm your account. Then return to this page and log in."
          );
          return;
        }

        await createMembership(data.user);
      } else {
        const { data, error: loginError } =
          await supabase.auth.signInWithPassword({
            email: normalizedEmail,
            password,
          });

        if (loginError) {
          setError(loginError.message);
          return;
        }

        if (!data.user) {
          setError("Could not retrieve your account.");
          return;
        }

        await createMembership(data.user);
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      {/* Registration and login selector */}
      <div className="mb-6 grid grid-cols-2 rounded-xl bg-gray-100 p-1">
        <button
          type="button"
          onClick={() => {
            setMode("register");
            setError("");
            setMessage("");
          }}
          className={`rounded-lg py-2.5 text-sm font-medium ${
            mode === "register"
              ? "bg-white text-gray-900 shadow-sm"
              : "text-gray-500"
          }`}
        >
          Create account
        </button>

        <button
          type="button"
          onClick={() => {
            setMode("login");
            setError("");
            setMessage("");
          }}
          className={`rounded-lg py-2.5 text-sm font-medium ${
            mode === "login"
              ? "bg-white text-gray-900 shadow-sm"
              : "text-gray-500"
          }`}
        >
          Log in — TEST
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* FULL NAME: registration only */}
        {mode === "register" ? (
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Full name
            </label>

            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              required
              minLength={2}
              autoComplete="name"
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-gray-500"
            />
          </div>
        ) : null}

        {/* EMAIL: registration and login */}
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Email address
          </label>

          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            autoComplete="email"
            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-gray-500"
          />
        </div>

        {/* PASSWORD: registration and login */}
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">
            Password
          </label>

          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={
              mode === "register"
                ? "At least 8 characters"
                : "Enter your password"
            }
            required
            minLength={mode === "register" ? 8 : undefined}
            autoComplete={
              mode === "register"
                ? "new-password"
                : "current-password"
            }
            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-gray-500"
          />
        </div>

        {/* ERROR MESSAGE */}
        {error && (
          <div className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* SUCCESS MESSAGE */}
        {message && (
          <div className="rounded-xl bg-blue-50 p-3 text-sm text-blue-700">
            {message}
          </div>
        )}

        {/* SUBMIT BUTTON */}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-gray-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-gray-700 disabled:opacity-50"
        >
          {loading
            ? "Please wait..."
            : mode === "register"
              ? "Create account and join"
              : "Log in and join"}
        </button>
      </form>

      <p className="mt-5 text-center text-xs leading-5 text-gray-400">
        Your account works across participating businesses.
        You only need to register once.
      </p>
    </div>
  );
}
