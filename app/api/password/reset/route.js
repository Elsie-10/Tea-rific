import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { supabaseAdmin } from "@/lib/supabase";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export async function POST(request) {
  try {
    const ipLimit = checkRateLimit(`password-update:${getClientIp(request)}`, 10, 15 * 60 * 1000);
    if (!ipLimit.success) {
      return NextResponse.json(
        { success: false, error: "Too many attempts. Please try again later." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { token, password } = body || {};
    if (typeof token !== "string" || token.length !== 43) {
      return NextResponse.json(
        { success: false, error: "This reset link is invalid or has expired. Request a new one." },
        { status: 400 }
      );
    }
    if (typeof password !== "string" || password.length < 8) {
      return NextResponse.json(
        { success: false, error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const tokenHash = createHash("sha256").update(token).digest("hex");
    const now = new Date().toISOString();
    const { data: consumedToken, error: tokenError } = await supabaseAdmin
      .from("password_reset_tokens")
      .update({ used_at: now })
      .eq("token_hash", tokenHash)
      .is("used_at", null)
      .gt("expires_at", now)
      .select("id, user_id")
      .maybeSingle();

    if (tokenError) throw new Error(`Unable to validate password reset token: ${tokenError.message}`);
    if (!consumedToken) {
      return NextResponse.json(
        { success: false, error: "This reset link is invalid or has expired. Request a new one." },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const { error: updateError } = await supabaseAdmin
      .from("users")
      .update({ password: hashedPassword })
      .eq("id", consumedToken.user_id);
    if (updateError) throw new Error(`Unable to update account password: ${updateError.message}`);

    const { error: invalidateError } = await supabaseAdmin
      .from("password_reset_tokens")
      .delete()
      .eq("user_id", consumedToken.user_id);
    if (invalidateError) console.error("Unable to invalidate remaining password reset tokens:", invalidateError.message);

    return NextResponse.json({ success: true, message: "Your password has been updated." });
  } catch (error) {
    console.error("Password update failed:", error);
    return NextResponse.json(
      { success: false, error: "Unable to reset your password. Please try again later." },
      { status: 500 }
    );
  }
}
