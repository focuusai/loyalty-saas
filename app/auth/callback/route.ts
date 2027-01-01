
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");

  if (!code) {
    return NextResponse.redirect(
      new URL("/login?error=confirmation_failed", request.url)
    );
  }

  const supabase = await createClient();

  const { error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    return NextResponse.redirect(
      new URL("/login?error=confirmation_failed", request.url)
    );
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return NextResponse.redirect(
      new URL("/login?error=confirmation_failed", request.url)
    );
  }

  // Check whether the user already belongs to a business.
  const { data: membership, error: membershipError } =
    await supabase
      .from("business_members")
      .select("business_id")
      .eq("user_id", user.id)
      .limit(1)
      .maybeSingle();

  if (membershipError) {
    return NextResponse.redirect(
      new URL("/login?error=account_setup_failed", request.url)
    );
  }

  // Create the business for a newly confirmed café owner.
  if (!membership) {
    const businessName = user.user_metadata?.business_name;
    const businessLocation =
      user.user_metadata?.business_location;

    if (businessName) {
      const { error: businessError } = await supabase.rpc(
        "create_business",
        {
          business_name: businessName,
          business_email: user.email ?? "",
          business_location: businessLocation ?? "",
        }
      );

      if (businessError) {
        return NextResponse.redirect(
          new URL("/login?error=account_setup_failed", request.url)
        );
      }

      return NextResponse.redirect(new URL("/", request.url));
    }

    return NextResponse.redirect(
      new URL("/my-cards", request.url)
    );
  }

  return NextResponse.redirect(new URL("/", request.url));
}
