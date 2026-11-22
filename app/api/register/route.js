import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import bcrypt from "bcryptjs";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { sanitizeText, sanitizeEmail, sanitizePhone } from "@/lib/sanitize";

export async function POST(request) {
  try {
    // Rate limit: Max 5 signups per hour per IP to prevent bot user spam
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`register:${clientIp}`, 5, 60 * 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { success: false, error: "Too many accounts created from this IP. Please try again later." },
        { status: 429 }
      );
    }

    const { name, email, password, phone } = await request.json();

    const cleanName = sanitizeText(name, 100);
    const cleanEmail = sanitizeEmail(email);
    const cleanPhone = sanitizePhone(phone);

    if (!cleanName || !cleanEmail || !password) {
      return NextResponse.json({ success: false, error: "Name, email and password are required." }, { status: 400 });
    }

    // Basic email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      return NextResponse.json({ success: false, error: "Please provide a valid email address." }, { status: 400 });
    }

    if (typeof password !== "string" || password.length < 8) {
      return NextResponse.json({ success: false, error: "Password must be at least 8 characters long." }, { status: 400 });
    }

    const { data: existing } = await supabaseAdmin.from("users").select("id").eq("email", cleanEmail).maybeSingle();
    if (existing) {
      return NextResponse.json({ success: false, error: "An account with this email already exists." }, { status: 409 });
    }

    const hashed = await bcrypt.hash(password, 12);
    const { data, error } = await supabaseAdmin
      .from("users")
      .insert({
        name: cleanName,
        email: cleanEmail,
        password: hashed,
        phone: cleanPhone || "",
        role: "customer"
      })
      .select("id, name, email, role")
      .single();

    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

