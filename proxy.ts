
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          response = NextResponse.next({ request });

          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });

          if (headers) {
            Object.entries(headers).forEach(([key, value]) => {
              response.headers.set(key, value);
            });
          }
        },
      },
    }
  );

  const { data } = await supabase.auth.getClaims();

  const userId = data?.claims?.sub;
  const isLoggedIn = Boolean(userId);
  const pathname = request.nextUrl.pathname;

  // Protect business-only routes from logged-out users.
  if (!isLoggedIn) {
    if (
      pathname === "/" ||
      pathname === "/scan" ||
      pathname.startsWith("/api/staff/")
    ) {
      return NextResponse.redirect(
        new URL("/login", request.url)
      );
    }

    return response;
  }

  // Check whether the logged-in user belongs to a business.
  const { data: membership, error: membershipError } =
    await supabase
      .from("business_members")
      .select("business_id, role")
      .eq("user_id", userId!)
      .limit(1)
      .maybeSingle();

  const isBusinessMember =
    !membershipError && membership !== null;

  // Protect business dashboard and staff API routes.
  if (
    pathname === "/" ||
    pathname === "/scan" ||
    pathname.startsWith("/api/staff/")
  ) {
    if (!isBusinessMember) {
      return NextResponse.redirect(
        new URL("/my-cards", request.url)
      );
    }

    // Only owners and staff can access the scanner.
    if (
      pathname === "/scan" &&
      membership?.role !== "owner" &&
      membership?.role !== "staff"
    ) {
      return NextResponse.redirect(
        new URL("/", request.url)
      );
    }
  }

  // Redirect logged-in users away from login/register.
  if (
    pathname === "/login" ||
    pathname === "/register"
  ) {
    return NextResponse.redirect(
      new URL(
        isBusinessMember ? "/" : "/my-cards",
        request.url
      )
    );
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
