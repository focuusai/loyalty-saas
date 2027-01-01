
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { stripe } from "@/lib/stripe";


export async function POST(request: Request) {
  try {
    // 1. Verify the logged-in user.
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "You must be logged in." },
        { status: 401 }
      );
    }

    // 2. Accept only monthly or yearly billing.
    const body = await request.json();
    const interval = body.interval;

    if (interval !== "monthly" && interval !== "yearly") {
      return NextResponse.json(
        { error: "Invalid billing interval." },
        { status: 400 }
      );
    }

    const priceId =
      interval === "monthly"
        ? process.env.STRIPE_MONTHLY_PRICE_ID
        : process.env.STRIPE_YEARLY_PRICE_ID;

    if (!priceId) {
      return NextResponse.json(
        { error: "Stripe price configuration is missing." },
        { status: 500 }
      );
    }

    // 3. Find the user's café membership.
    const { data: membership, error: membershipError } =
      await supabase
        .from("business_members")
        .select("business_id, role")
        .eq("user_id", user.id)
        .eq("role", "owner")
        .limit(1)
        .maybeSingle();

    if (membershipError) {
      throw membershipError;
    }

    if (!membership) {
      return NextResponse.json(
        { error: "Only a café owner can purchase a subscription." },
        { status: 403 }
      );
    }

    const businessId = membership.business_id;

    // 4. Check for an existing subscription record.
    const { data: existingSubscription, error: subscriptionError } =
      await supabase
        .from("subscriptions")
        .select("stripe_customer_id, status")
        .eq("business_id", businessId)
        .maybeSingle();

    if (subscriptionError) {
      throw subscriptionError;
    }

    if (
      existingSubscription &&
      ["active", "trialing", "past_due", "unpaid"].includes(
        existingSubscription.status
      )
    ) {
      return NextResponse.json(
        { error: "This café already has a subscription. Please manage your existing subscription instead." },
        { status: 409 }
      );
    }

    // 5. Create Stripe Checkout Session.
    const origin = new URL(request.url).origin;

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",

      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],

      ...(existingSubscription?.stripe_customer_id
        ? { customer: existingSubscription.stripe_customer_id }
        : { customer_email: user.email }),

      client_reference_id: businessId,

      metadata: {
        business_id: businessId,
        user_id: user.id,
        billing_interval: interval,
      },

      subscription_data: {
        metadata: {
          business_id: businessId,
          user_id: user.id,
          billing_interval: interval,
        },
      },

      success_url:
        `${origin}/billing/success?session_id={CHECKOUT_SESSION_ID}`,

      cancel_url: `${origin}/billing?canceled=1`,
    });

    if (!session.url) {
      throw new Error("Stripe did not return a Checkout URL.");
    }

    return NextResponse.json({
      url: session.url,
    });

  } catch (error) {
    console.error("Stripe Checkout error:", error);

    return NextResponse.json(
      { error: "Unable to start checkout. Please try again." },
      { status: 500 }
    );
  }
}
