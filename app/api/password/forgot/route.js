import { randomBytes, createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { sanitizeEmail } from "@/lib/sanitize";

const GENERIC_RESPONSE = {
  success: true,
  message: "If an account exists for that email, a password reset link will be sent.",
};

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export async function POST(request) {
  try {
    const ipLimit = checkRateLimit(`password-reset:${getClientIp(request)}`, 5, 15 * 60 * 1000);
    if (!ipLimit.success) {
      return NextResponse.json(
        { success: false, error: "Too many requests. Please try again later." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const email = sanitizeEmail(body?.email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    const emailLimit = checkRateLimit(`password-reset-email:${email}`, 3, 60 * 60 * 1000);
    if (!emailLimit.success) return NextResponse.json(GENERIC_RESPONSE);

    const resendApiKey = process.env.RESEND_API_KEY;
    const fromEmail = process.env.RESEND_FROM_EMAIL;
    const baseUrl = process.env.NEXTAUTH_URL;
    if (!resendApiKey || !fromEmail || !baseUrl) {
      console.error("Password reset requires RESEND_API_KEY, RESEND_FROM_EMAIL, and NEXTAUTH_URL.");
      return NextResponse.json(
        { success: false, error: "Password reset is temporarily unavailable. Please try again later." },
        { status: 503 }
      );
    }

    const { data: user, error: userError } = await supabaseAdmin
      .from("users")
      .select("id, email")
      .eq("email", email)
      .maybeSingle();
    if (userError) throw new Error(`Unable to look up password reset account: ${userError.message}`);
    if (!user) return NextResponse.json(GENERIC_RESPONSE);

    const token = randomBytes(32).toString("base64url");
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const { data: resetToken, error: tokenError } = await supabaseAdmin
      .from("password_reset_tokens")
      .insert({ user_id: user.id, token_hash: tokenHash, expires_at: expiresAt })
      .select("id")
      .single();
    if (tokenError) throw new Error(`Unable to create password reset token: ${tokenError.message}`);

    const resetUrl = new URL("/auth/reset-password", baseUrl);
    resetUrl.searchParams.set("token", token);
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [user.email],
          subject: "Reset your Tea-rific Treats password",
          html: `<p>We received a request to reset your Tea-rific Treats account password.</p><p><a href="${resetUrl.toString()}">Reset your password</a></p><p>This link expires in one hour. If you did not request a reset, you can ignore this email.</p>`,
        }),
      });

      if (!response.ok) {
        console.error("Password reset email delivery failed with Resend status", response.status);
        const { error: deleteError } = await supabaseAdmin
          .from("password_reset_tokens")
          .delete()
          .eq("id", resetToken.id);
        if (deleteError) console.error("Unable to remove unsent password reset token:", deleteError.message);
        return NextResponse.json(GENERIC_RESPONSE);
      }
    } catch (error) {
      console.error("Password reset email delivery failed:", error);
      const { error: deleteError } = await supabaseAdmin
        .from("password_reset_tokens")
        .delete()
        .eq("id", resetToken.id);
      if (deleteError) console.error("Unable to remove unsent password reset token:", deleteError.message);
      return NextResponse.json(GENERIC_RESPONSE);
    }

    const { error: oldTokensError } = await supabaseAdmin
      .from("password_reset_tokens")
      .delete()
      .eq("user_id", user.id)
      .neq("token_hash", tokenHash);
    if (oldTokensError) console.error("Unable to invalidate older password reset tokens:", oldTokensError.message);

    return NextResponse.json(GENERIC_RESPONSE);
  } catch (error) {
    console.error("Password reset request failed:", error);
    return NextResponse.json(
      { success: false, error: "Unable to process your request. Please try again later." },
      { status: 500 }
    );
  }
}
