import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

export async function POST(request) {
  try {
    // ── Security Check: Verify Webhook Secret ────────────────────────────────
    const { searchParams } = new URL(request.url);
    const providedSecret = searchParams.get("secret");
    const expectedSecret = process.env.MPESA_WEBHOOK_SECRET;

    if (expectedSecret && providedSecret !== expectedSecret) {
      console.warn("⚠️  Unauthorized M-Pesa callback attempt detected (secret mismatch)");
      return NextResponse.json({ ResultCode: 1, ResultDesc: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const callback = body?.Body?.stkCallback;
    if (!callback) return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });

    const { CheckoutRequestID, MerchantRequestID, ResultCode, ResultDesc, CallbackMetadata } = callback;

    const { data: order } = await supabaseAdmin
      .from("orders")
      .select("id, payment_status")
      .eq("checkout_request_id", CheckoutRequestID)
      .maybeSingle();

    if (!order) {
      console.warn("M-Pesa callback: No matching order found for CheckoutRequestID", CheckoutRequestID);
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
    }

    // ── Replay attack prevention: Don't re-process already Paid orders ────────
    if (order.payment_status === "Paid") {
      return NextResponse.json({ ResultCode: 0, ResultDesc: "Already processed" });
    }

    if (Number(ResultCode) === 0) {
      const meta = {};
      CallbackMetadata?.Item?.forEach((item) => { meta[item.Name] = item.Value; });
      await supabaseAdmin.from("orders").update({
        payment_status: "Paid",
        order_status: "Preparing",
        mpesa_receipt_number: meta.MpesaReceiptNumber || null,
        mpesa_transaction_id: String(CheckoutRequestID || MerchantRequestID || meta.TransactionDate || ""),
      }).eq("id", order.id);
    } else {
      console.warn("M-Pesa callback payment failed or cancelled:", { CheckoutRequestID, ResultCode, ResultDesc });
      await supabaseAdmin
        .from("orders")
        .update({
          payment_status: "Failed",
          checkout_request_id: CheckoutRequestID || null,
        })
        .eq("id", order.id);
    }

    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
  } catch (err) {
    console.error("M-Pesa callback error:", err);
    return NextResponse.json({ ResultCode: 0, ResultDesc: "Accepted" });
  }
}
