import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import JoinForm from "./JoinForm";

type PageProps = {
  params: Promise<{
    slug: string;
  }>;
};

type Business = {
  id: string;
  name: string;
  brand_color: string | null;
  logo_url: string | null;
};

function LoadingPage() {
  return (
    <main className="min-h-screen bg-[#F5F4F0] flex items-center justify-center px-5">
      <div className="rounded-3xl bg-white p-8 shadow-sm">
        <p className="text-sm text-gray-500">
          Loading business...
        </p>
      </div>
    </main>
  );
}

async function BusinessContent({ params }: PageProps) {
  await connection();

  const { slug } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "get_public_business_by_slug_with_branding",
    {
      p_slug: slug,
    }
  );

  if (error || !data || data.length === 0) {
    notFound();
  }

  const business = data[0] as Business;
  const brandColor = business.brand_color || "#173B5E";

  return (
    <main className="min-h-screen bg-[#F5F4F0] flex items-center justify-center px-5 py-12">
      <div className="w-full max-w-md overflow-hidden rounded-[28px] border border-gray-200/80 bg-white shadow-xl shadow-slate-900/5">

        <div
          className="h-2 w-full"
          style={{ backgroundColor: brandColor }}
        />

        <div className="p-8 sm:p-10">

          <div className="mb-8 text-center">

            {business.logo_url ? (
              <img
                src={business.logo_url}
                alt={`${business.name} logo`}
                className="mx-auto mb-6 h-20 w-20 rounded-2xl object-cover"
              />
            ) : (
              <div
                className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl text-2xl font-semibold text-white"
                style={{ backgroundColor: brandColor }}
              >
                {business.name.charAt(0).toUpperCase()}
              </div>
            )}

            <p
              className="text-xs font-semibold tracking-[0.22em] uppercase"
              style={{ color: brandColor }}
            >
              DIGITAL LOYALTY
            </p>

            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-[#1D2D40]">
              Join {business.name}
            </h1>

            <p className="mt-3 text-sm leading-6 text-[#6D7C8D]">
              Create your customer account and start collecting
              loyalty rewards with {business.name}.
            </p>
          </div>

          <JoinForm
            slug={slug}
            businessName={business.name}
          />

          <p className="mt-8 text-center text-xs text-gray-400">
            Powered by FocuusAI
          </p>

        </div>
      </div>
    </main>
  );
}

export default function JoinBusinessPage({ params }: PageProps) {
  return (
    <Suspense fallback={<LoadingPage />}>
      <BusinessContent params={params} />
    </Suspense>
  );
}