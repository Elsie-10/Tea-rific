import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { formatPhoneNumber, initiateStkPush, validateMpesaConfig } from "@/lib/mpesa";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { sanitizePhone } from "@/lib/sanitize";

export async function POST(request) {
  // Rate limit: Max 5 STK push requests per minute per IP to prevent STK push flooding / DoS
  const clientIp = getClientIp(request);
  const rateCheck = checkRateLimit(`stkpush:${clientIp}`, 5, 60 * 1000);
  if (!rateCheck.success) {
    return NextResponse.json(
      { success: false, error: "Too many payment requests. Please wait a moment before trying again." },
      { status: 429 }
    );
  }

  let orderIdForFailureUpdate = null;
  try {
    const { phone, amount, orderId } = await request.json();
    orderIdForFailureUpdate = orderId;
    if (!phone || !amount || !orderId) {
      return NextResponse.json({ success: false, error: "Missing required fields" }, { status: 400 });
    }

    // Validate UUID format for orderId to prevent injection or invalid lookups
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(orderId));
    if (!isUUID) {
      return NextResponse.json({ success: false, error: "Invalid order ID" }, { status: 400 });
    }

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      return NextResponse.json({ success: false, error: "Invalid amount" }, { status: 400 });
    }
    const config = validateMpesaConfig();
    if (!config.isValid) {
      return NextResponse.json(
        { success: false, error: `M-Pesa configuration missing: ${config.missing.join(", ")}` },
        { status: 500 }
      );
    }

    const { data: order, error } = await supabaseAdmin.from("orders").select("id, total, payment_status").eq("id", orderId).maybeSingle();
    if (error || !order) {
      return NextResponse.json({ success: false, error: "Order not found" }, { status: 404 });
    }

    if (order.payment_status === "Paid") {
      return NextResponse.json({ success: false, error: "This order has already been paid." }, { status: 400 });
    }

    const cleanedPhone = sanitizePhone(phone);
    const normalizedPhone = formatPhoneNumber(cleanedPhone);
    const stkResponse = await initiateStkPush({ phone: normalizedPhone, amount: numericAmount, orderId });

    await supabaseAdmin
      .from("orders")
      .update({
        checkout_request_id: stkResponse.CheckoutRequestID,
        payment_status: "Pending",
      })
      .eq("id", orderId);

    return NextResponse.json({
      success: true,
      message: "STK Push sent. Check your phone.",
      CheckoutRequestID: stkResponse.CheckoutRequestID,
      CustomerMessage: stkResponse.CustomerMessage || null,
    });
  } catch (err) {
    console.error("POST /api/mpesa/stkpush error:", err);
    if (orderIdForFailureUpdate) {
      await supabaseAdmin
        .from("orders")
        .update({ payment_status: "Failed" })
        .eq("id", orderIdForFailureUpdate);
    }
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
