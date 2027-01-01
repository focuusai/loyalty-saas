
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { stripe } from "@/lib/stripe";


const supabaseAdmin = createSupabaseClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

function getSubscriptionIdFromInvoice(
  invoice: Stripe.Invoice
): string | null {
  const parent = invoice.parent as unknown as {
    type?: string;
    subscription_details?: {
      subscription?: string | { id: string };
    };
  } | null;

  const subscription = parent?.subscription_details?.subscription;

  if (typeof subscription === "string") {
    return subscription;
  }

  if (subscription && typeof subscription === "object") {
    return subscription.id;
  }

  // Compatibility with older Stripe event formats.
  const legacyInvoice = invoice as Stripe.Invoice & {
    subscription?: string | { id: string } | null;
  };

  if (typeof legacyInvoice.subscription === "string") {
    return legacyInvoice.subscription;
  }

  if (legacyInvoice.subscription) {
    return legacyInvoice.subscription.id;
  }

  return null;
}

async function syncSubscription(subscriptionId: string) {
  // Always retrieve the latest subscription state from Stripe.
  const subscription =
    await stripe.subscriptions.retrieve(subscriptionId);

  let businessId = subscription.metadata.business_id;

  // If metadata is missing, look up the existing database record.
  if (!businessId) {
    const { data: existing, error } = await supabaseAdmin
      .from("subscriptions")
      .select("business_id")
      .eq("stripe_subscription_id", subscription.id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    businessId = existing?.business_id;
  }

  if (!businessId) {
    throw new Error(
      `No business ID found for Stripe subscription ${subscription.id}`
    );
  }

  const firstItem = subscription.items.data[0];

  if (!firstItem) {
    throw new Error("Stripe subscription has no price item.");
  }

  const priceId = firstItem.price.id;

  const interval =
    priceId === process.env.STRIPE_YEARLY_PRICE_ID
      ? "yearly"
      : priceId === process.env.STRIPE_MONTHLY_PRICE_ID
        ? "monthly"
        : null;

  if (!interval) {
    throw new Error(`Unknown Stripe price ID: ${priceId}`);
  }

  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;

  const periodStart = firstItem.current_period_start;
  const periodEnd = firstItem.current_period_end;

  const { error } = await supabaseAdmin
    .from("subscriptions")
    .upsert(
      {
        business_id: businessId,
        payment_method: "stripe",
        plan_interval: interval,
        status: subscription.status,
        stripe_customer_id: customerId,
        stripe_subscription_id: subscription.id,
        stripe_price_id: priceId,
        current_period_start: periodStart
          ? new Date(periodStart * 1000).toISOString()
          : null,
        current_period_end: periodEnd
          ? new Date(periodEnd * 1000).toISOString()
          : null,
        cancel_at_period_end: subscription.cancel_at_period_end,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: "business_id",
      }
    );

  if (error) {
    throw error;
  }
}

export async function POST(request: Request) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.error("Missing STRIPE_WEBHOOK_SECRET");

    return NextResponse.json(
      { error: "Webhook configuration is incomplete." },
      { status: 500 }
    );
  }

  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json(
      { error: "Missing Stripe signature." },
      { status: 400 }
    );
  }

  // Stripe signatures must be checked against the original raw body.
  const body = await request.text();

  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      webhookSecret
    );
  } catch (error) {
    console.error("Invalid Stripe webhook signature:", error);

    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 400 }
    );
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;

        if (session.mode === "subscription") {
          const subscriptionId =
            typeof session.subscription === "string"
              ? session.subscription
              : session.subscription?.id;

          if (subscriptionId) {
            await syncSubscription(subscriptionId);
          }
        }

        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;

        await syncSubscription(subscription.id);
        break;
      }

      case "invoice.paid":
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const subscriptionId =
          getSubscriptionIdFromInvoice(invoice);

        if (subscriptionId) {
          await syncSubscription(subscriptionId);
        }

        break;
      }

      default:
        // Other Stripe events are intentionally ignored.
        break;
    }

    return NextResponse.json({ received: true });

  } catch (error) {
    console.error("Stripe webhook processing failed:", error);

    // Stripe will retry events when our endpoint returns an error.
    return NextResponse.json(
      { error: "Webhook processing failed." },
      { status: 500 }
    );
  }
}
