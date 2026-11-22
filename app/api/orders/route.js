export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { sanitizeText, sanitizePhone } from "@/lib/sanitize";

export async function POST(request) {
  try {
    // Rate limit: Max 10 order creations per 5 minutes per IP
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(`order_create:${clientIp}`, 10, 5 * 60 * 1000);
    if (!rateCheck.success) {
      return NextResponse.json(
        { success: false, error: "Too many orders placed recently. Please wait a few minutes." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { customerName, phone, location, items, total, userId } = body;

    const cleanName = sanitizeText(customerName, 100);
    const cleanPhone = sanitizePhone(phone);
    const cleanLocation = sanitizeText(location, 200);

    if (!cleanName)
      return NextResponse.json({ success: false, error: "Customer name is required." }, { status: 400 });
    if (!cleanPhone || cleanPhone.length < 9)
      return NextResponse.json({ success: false, error: "A valid phone number is required." }, { status: 400 });
    if (!cleanLocation)
      return NextResponse.json({ success: false, error: "Delivery location is required." }, { status: 400 });
    if (!items || !Array.isArray(items) || items.length === 0)
      return NextResponse.json({ success: false, error: "Order must have at least one item." }, { status: 400 });

    // ── Security Check: Server-side recalculation & Price Integrity ──────────
    let serverCalculatedTotal = 0;
    const validatedItems = [];

    for (const item of items) {
      const qty = parseInt(item.quantity, 10);
      const price = Number(item.price);

      if (!Number.isInteger(qty) || qty < 1 || qty > 100) {
        return NextResponse.json({ success: false, error: `Invalid quantity for item "${item.name}".` }, { status: 400 });
      }
      if (!Number.isFinite(price) || price < 0) {
        return NextResponse.json({ success: false, error: `Invalid price for item "${item.name}".` }, { status: 400 });
      }

      serverCalculatedTotal += price * qty;

      const rawId = item.productId || item.id || item._id || null;
      const isUUID = rawId &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(rawId));

      validatedItems.push({
        product_id: isUUID ? rawId : null,
        name: sanitizeText(item.name, 150),
        price,
        quantity: qty,
        image: typeof item.image === "string" ? item.image.slice(0, 300) : null,
        custom_note: sanitizeText(item.customNote || "", 500) || null,
      });
    }

    // Verify client total matches server calculation (prevent price tampering)
    const clientTotal = Number(total);
    if (!Number.isFinite(clientTotal) || Math.abs(serverCalculatedTotal - clientTotal) > 0.01) {
      console.warn("⚠️ Price mismatch detected:", { clientTotal, serverCalculatedTotal });
      return NextResponse.json(
        { success: false, error: "Order total discrepancy detected. Please refresh your cart and try again." },
        { status: 400 }
      );
    }

    const { data: order, error: orderErr } = await supabaseAdmin
      .from("orders")
      .insert({
        customer_name:  cleanName,
        phone:          cleanPhone,
        location:       cleanLocation,
        total:          serverCalculatedTotal,
        user_id:        userId || null,
        payment_status: "Pending",
        order_status:   "Pending",
      })
      .select()
      .single();

    if (orderErr) {
      console.error("Order insert error:", orderErr);
      return NextResponse.json({ success: false, error: orderErr.message }, { status: 500 });
    }

    const orderItems = validatedItems.map((i) => ({
      ...i,
      order_id: order.id,
    }));

    const { error: itemsErr } = await supabaseAdmin
      .from("order_items")
      .insert(orderItems);

    if (itemsErr) {
      console.error("Order items error:", itemsErr.message);
      // Clean up orphaned order on failure
      await supabaseAdmin.from("orders").delete().eq("id", order.id);
      return NextResponse.json({
        success: false,
        error: "Failed to save order items. Please try again.",
      }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: order }, { status: 201 });

  } catch (err) {
    console.error("POST /api/orders crashed:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function GET(request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session)
      return NextResponse.json({ success: false, error: "Not signed in." }, { status: 401 });
    if (session.user.role !== "owner")
      return NextResponse.json({ success: false, error: "Owner access only." }, { status: 403 });

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const page   = Math.max(1, parseInt(searchParams.get("page")  || "1"));
    const limit  = Math.min(50, parseInt(searchParams.get("limit") || "20"));
    const from   = (page - 1) * limit;

    let query = supabaseAdmin
      .from("orders")
      .select("*, order_items(*)", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(from, from + limit - 1);

    if (status && status !== "All")
      query = query.eq("order_status", status);

    const { data, error, count } = await query;

    if (error) {
      console.error("GET /api/orders error:", error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      data: data || [],
      pagination: {
        total: count || 0,
        page,
        limit,
        pages: Math.ceil((count || 0) / limit),
      },
    });

  } catch (err) {
    console.error("GET /api/orders crashed:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}