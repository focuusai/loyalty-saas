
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

function LoadingPage() {
  return (
    <main className="min-h-screen bg-[#f7f7f5] flex items-center justify-center px-5">
      <div className="rounded-3xl bg-white p-8 shadow-sm">
        <p className="text-sm text-gray-500">
          Loading business...
        </p>
      </div>
    </main>
  );
}

async function BusinessContent({ params }: PageProps) {
  // Wait for the incoming request inside the Suspense boundary.
  await connection();

  const { slug } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase.rpc(
    "get_public_business_by_slug",
    {
      p_slug: slug,
    }
  );

  if (error || !data || data.length === 0) {
    notFound();
  }

  const business = data[0];

  return (
    <main className="min-h-screen bg-[#f7f7f5] flex items-center justify-center px-5 py-12">
      <div className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-8 shadow-sm">
        <div className="mb-8 text-center">
          <p className="text-sm font-semibold tracking-wide text-gray-400">
            DIGITAL LOYALTY
          </p>

          <h1 className="mt-5 text-3xl font-semibold text-gray-900">
            Join {business.name}
          </h1>

          <p className="mt-3 text-sm leading-6 text-gray-500">
            Create your customer account and start collecting
            loyalty rewards with {business.name}.
          </p>
        </div>

        <JoinForm
          slug={slug}
          businessName={business.name}
        />

        <p className="mt-8 text-center text-xs text-gray-400">
          Powered by your digital loyalty platform
        </p>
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
