"use client";

import { useState } from "react";
import Link from "next/link";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/password/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(data.error || "Unable to process your request. Please try again.");
      } else {
        setMessage(data.message);
      }
    } catch {
      setError("Unable to process your request. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F3EE] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-[#2C2C2C]">Forgot password?</h1>
          <p className="mt-2 text-sm text-[#6B3F1F]">
            Enter your email and we’ll send a password reset link if an account exists.
          </p>
        </div>

        {message ? (
          <div className="mb-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            {message}
          </div>
        ) : null}
        {error ? (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-semibold text-[#2C2C2C]">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-2xl border border-[#E5D9C5] bg-[#FBF7F1] px-4 py-3 text-sm text-[#2C2C2C] outline-none focus:border-[#6B3F1F] focus:ring-2 focus:ring-[#EDE0D0]"
              placeholder="you@example.com"
              required
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-2xl bg-[#6B3F1F] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#52311a] disabled:cursor-not-allowed disabled:opacity-70"
            disabled={loading}
          >
            {loading ? "Sending…" : "Send reset link"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#6B3F1F]">
          <Link href="/auth/login" className="font-semibold underline">Back to sign in</Link>
        </p>
      </div>
    </div>
  );
}
