
import { NextRequest, NextResponse } from "next/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  try {
    // 1. Verify the logged-in user
    const supabase = await createClient();

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json(
        { error: "You must be logged in." },
        { status: 401 }
      );
    }

    // 2. Verify business ownership
    const { data: membership, error: membershipError } =
      await supabase
        .from("business_members")
        .select("business_id, role")
        .eq("user_id", user.id)
        .maybeSingle();

    if (membershipError || !membership) {
      return NextResponse.json(
        { error: "Business membership not found." },
        { status: 403 }
      );
    }

    if (membership.role !== "owner") {
      return NextResponse.json(
        { error: "Only the business owner can invite staff." },
        { status: 403 }
      );
    }

    // 3. Validate invitation details
    const body = await request.json();

    const fullName =
      typeof body.fullName === "string"
        ? body.fullName.trim()
        : "";

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    if (
      !fullName ||
      !email ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json(
        { error: "Enter a valid name and email address." },
        { status: 400 }
      );
    }

    // 4. Create the administrative client
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secretKey = process.env.SUPABASE_SECRET_KEY;

    if (!supabaseUrl || !secretKey) {
      return NextResponse.json(
        { error: "Server configuration is missing." },
        { status: 500 }
      );
    }

    const admin = createAdminClient(supabaseUrl, secretKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });

    // 5. Build the exact invitation redirect URL
    const siteUrl =
      process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin;

    const redirectTo = new URL(
      "/auth/callback",
      siteUrl
    ).toString();

    // 6. Send the invitation
    const { data: invitation, error: invitationError } =
      await admin.auth.admin.inviteUserByEmail(email, {
        redirectTo,
        data: {
          full_name: fullName,
        },
      });

    if (invitationError || !invitation.user) {
      return NextResponse.json(
        {
          error:
            invitationError?.message ||
            "Could not create the invitation.",
        },
        { status: 400 }
      );
    }

    // 7. Add employee to the business
    const { error: insertError } = await admin
      .from("business_members")
      .insert({
        business_id: membership.business_id,
        user_id: invitation.user.id,
        role: "staff",
        full_name: fullName,
        email,
      });

    if (insertError) {
      await admin.auth.admin.deleteUser(invitation.user.id);

      return NextResponse.json(
        { error: insertError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Invitation sent to ${email}.`,
    });
  } catch (error) {
    console.error("Staff invitation error:", error);

    return NextResponse.json(
      { error: "An unexpected error occurred." },
      { status: 500 }
    );
  }
}
