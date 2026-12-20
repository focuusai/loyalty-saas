
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type LoyaltyCard = {
  business_id: string;
  business_name: string;
  business_slug: string;
  customer_id: string;
  customer_name: string;
  program_id: string;
  program_name: string;
  stamps_required: number;
  reward_name: string;
  current_stamps: number;
};

export default function MyCardsPage() {
  const router = useRouter();

  const [supabase] = useState(() => createClient());
  const [cards, setCards] = useState<LoyaltyCard[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadCards = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        router.replace("/login");
        return;
      }

      const { data, error: cardsError } = await supabase.rpc(
        "get_my_loyalty_cards"
      );

      if (cardsError) {
        setError(cardsError.message);
        return;
      }

      const customerCards = (data || []) as LoyaltyCard[];

      setCards(customerCards);

      if (customerCards.length > 0) {
        setCustomerName(customerCards[0].customer_name);
      }

      setLastUpdated(new Date());
    } catch {
      setError("Something went wrong while loading your cards.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router, supabase]);

  useEffect(() => {
    loadCards();
  }, [loadCards]);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-[#f7f7f5] text-gray-900">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <div className="text-2xl font-semibold tracking-tight">
            loyalty<span className="text-gray-400">.</span>
          </div>

          <button
            onClick={handleLogout}
            className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium transition hover:bg-gray-100"
          >
            Log out
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-gray-500">
              CUSTOMER ACCOUNT
            </p>

            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              My loyalty cards
            </h1>

            {customerName && (
              <p className="mt-2 text-gray-500">
                Welcome, {customerName}.
              </p>
            )}

            {lastUpdated && (
              <p className="mt-1 text-xs text-gray-400">
                Last updated: {lastUpdated.toLocaleTimeString()}
              </p>
            )}
          </div>

          <button
            onClick={() => loadCards(true)}
            disabled={loading || refreshing}
            className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-medium transition hover:bg-gray-100 disabled:opacity-50"
          >
            <span className={refreshing ? "animate-spin" : ""}>↻</span>
            {refreshing ? "Refreshing..." : "Refresh cards"}
          </button>
        </div>

        <div className="mb-8 rounded-2xl border border-gray-200 bg-white p-5">
          <p className="font-semibold">Want to collect more stamps?</p>
          <p className="mt-1 text-sm leading-6 text-gray-500">
            Visit a participating business and scan its loyalty QR code
            to join its rewards program.
          </p>
        </div>

        {loading && (
          <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
            <p className="text-sm text-gray-500">
              Loading your loyalty cards...
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-red-200 bg-white p-6">
            <p className="font-medium text-red-600">
              Could not load your loyalty cards.
            </p>

            <p className="mt-2 text-sm text-gray-500">{error}</p>

            <button
              onClick={() => loadCards(true)}
              className="mt-4 rounded-xl bg-gray-900 px-4 py-3 text-sm font-medium text-white hover:bg-gray-700"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && cards.length === 0 && (
          <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center">
            <div className="text-4xl">◇</div>

            <h2 className="mt-4 text-xl font-semibold">
              No loyalty cards yet
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
              Your loyalty cards will appear here after you create
              an account and join a participating business.
            </p>
          </div>
        )}

        {!loading && !error && cards.length > 0 && (
          <div className="grid gap-5 md:grid-cols-2">
            {cards.map((card) => {
              const stamps = Math.max(0, card.current_stamps);
              const required = card.stamps_required;
              const progress = Math.min(100, (stamps / required) * 100);
              const rewardReady = stamps >= required;
              const remaining = Math.max(0, required - stamps);

              return (
                <section
                  key={`${card.customer_id}-${card.program_id}`}
                  className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
                        {card.business_name}
                      </p>

                      <h2 className="mt-2 text-xl font-semibold">
                        {card.program_name}
                      </h2>

                      <p className="mt-1 text-sm text-gray-500">
                        Reward: {card.reward_name}
                      </p>
                    </div>

                    <div className="rounded-xl bg-gray-100 px-3 py-2 text-sm font-semibold">
                      {stamps}/{required}
                    </div>
                  </div>

                  <div className="mt-7">
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-sm font-medium text-gray-600">
                        Stamp progress
                      </p>

                      <p className="text-sm font-semibold">
                        {Math.round(progress)}%
                      </p>
                    </div>

                    <div className="h-3 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className="h-full rounded-full bg-gray-900 transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-6 grid grid-cols-5 gap-2 sm:grid-cols-10">
                    {Array.from({ length: required }, (_, index) => (
                      <div
                        key={index}
                        className={`flex aspect-square items-center justify-center rounded-full border text-xs font-semibold ${
                          index < stamps
                            ? "border-gray-900 bg-gray-900 text-white"
                            : "border-gray-200 bg-white text-gray-300"
                        }`}
                      >
                        {index < stamps ? "✓" : index + 1}
                      </div>
                    ))}
                  </div>

                  <div
                    className={`mt-6 rounded-xl p-4 ${
                      rewardReady
                        ? "bg-gray-900 text-white"
                        : "bg-[#f7f7f5] text-gray-700"
                    }`}
                  >
                    {rewardReady ? (
                      <>
                        <p className="font-semibold">
                          Reward ready to redeem
                        </p>

                        <p className="mt-1 text-sm opacity-80">
                          Show this card to the staff to claim:{" "}
                          {card.reward_name}.
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-semibold">
                          {remaining} more{" "}
                          {remaining === 1 ? "stamp" : "stamps"} to go
                        </p>

                        <p className="mt-1 text-sm text-gray-500">
                          Keep collecting stamps to unlock{" "}
                          {card.reward_name}.
                        </p>
                      </>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        <p className="mt-10 text-center text-xs text-gray-400">
          Your digital loyalty cards · Development Version
        </p>
      </div>
    </main>
  );
}
