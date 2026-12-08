"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.search).get("token") || "");
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage("");
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(data.error || "Unable to reset your password. Please request a new link.");
      } else {
        setMessage(data.message);
        setPassword("");
        setConfirmPassword("");
      }
    } catch {
      setError("Unable to reset your password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F3EE] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-xl">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-[#2C2C2C]">Reset password</h1>
          <p className="mt-2 text-sm text-[#6B3F1F]">Choose a new password for your account.</p>
        </div>

        {message ? (
          <div className="mb-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
            {message}{" "}
            <Link href="/auth/login" className="font-semibold underline">Sign in</Link>
          </div>
        ) : null}
        {error ? (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-semibold text-[#2C2C2C]">
              New password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-2xl border border-[#E5D9C5] bg-[#FBF7F1] px-4 py-3 text-sm text-[#2C2C2C] outline-none focus:border-[#6B3F1F] focus:ring-2 focus:ring-[#EDE0D0]"
              minLength={8}
              required
              disabled={!token || Boolean(message)}
            />
          </div>
          <div>
            <label htmlFor="confirm-password" className="mb-2 block text-sm font-semibold text-[#2C2C2C]">
              Confirm new password
            </label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="w-full rounded-2xl border border-[#E5D9C5] bg-[#FBF7F1] px-4 py-3 text-sm text-[#2C2C2C] outline-none focus:border-[#6B3F1F] focus:ring-2 focus:ring-[#EDE0D0]"
              minLength={8}
              required
              disabled={!token || Boolean(message)}
            />
          </div>
          {!token ? (
            <p className="text-sm text-red-700">
              This reset link is invalid.{" "}
              <Link href="/auth/forgot-password" className="font-semibold underline">Request a new link</Link>
            </p>
          ) : null}
          <button
            type="submit"
            className="w-full rounded-2xl bg-[#6B3F1F] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#52311a] disabled:cursor-not-allowed disabled:opacity-70"
            disabled={loading || !token || Boolean(message)}
          >
            {loading ? "Updating…" : "Update password"}
          </button>
        </form>
      </div>
    </div>
  );
}
