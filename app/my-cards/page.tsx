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
  brand_color: string | null;
  logo_url: string | null;
};

function getSafeBrandColor(color: string | null) {
  return color && /^#[0-9A-Fa-f]{6}$/.test(color)
    ? color
    : "#173B5E";
}

export default function MyCardsPage() {
  const router = useRouter();

  const [supabase] = useState(() => createClient());
  const [cards, setCards] = useState<LoyaltyCard[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [removingCardId, setRemovingCardId] = useState<string | null>(null);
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
        "get_my_loyalty_cards_branded"
      );

      if (cardsError) {
        setError(cardsError.message);
        return;
      }

      const customerCards = (data || []) as LoyaltyCard[];

      setCards(customerCards);
      setCustomerName(
        customerCards.length > 0
          ? customerCards[0].customer_name
          : ""
      );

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

  async function handleRemoveCard(card: LoyaltyCard) {
    const confirmed = window.confirm(
      `Remove ${card.program_name} from your loyalty cards at ${card.business_name}?\n\nYour stamps and transaction history will be preserved.`
    );

    if (!confirmed) return;

    setRemovingCardId(card.program_id);
    setError("");

    try {
      const { error: removeError } = await supabase.rpc(
        "hide_my_loyalty_card",
        {
          p_program_id: card.program_id,
        }
      );

      if (removeError) {
        setError(removeError.message);
        return;
      }

      await loadCards(true);
    } catch {
      setError("Could not remove this loyalty card. Please try again.");
    } finally {
      setRemovingCardId(null);
    }
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-[#F5F4F0] text-[#1D2D40]">

      <header className="border-b border-[#E6E8EB] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
          <div className="text-2xl font-semibold tracking-tight text-[#173B5E]">
            focuusai<span className="text-[#C9A96E]">.</span>
          </div>

          <button
            onClick={handleLogout}
            className="rounded-xl border border-[#E6E8EB] px-4 py-2 text-sm font-medium transition hover:bg-[#F5F4F0]"
          >
            Log out
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-10">

        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.16em] text-[#6D7C8D]">
              Customer account
            </p>

            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#173B5E]">
              My loyalty cards
            </h1>

            {customerName && (
              <p className="mt-2 text-[#6D7C8D]">
                Welcome, {customerName}.
              </p>
            )}

            {lastUpdated && (
              <p className="mt-1 text-xs text-[#6D7C8D]">
                Last updated: {lastUpdated.toLocaleTimeString()}
              </p>
            )}
          </div>

          <button
            onClick={() => loadCards(true)}
            disabled={loading || refreshing || removingCardId !== null}
            className="flex items-center gap-2 rounded-xl border border-[#E6E8EB] bg-white px-4 py-3 text-sm font-medium text-[#173B5E] transition hover:bg-[#F5F4F0] disabled:opacity-50"
          >
            <span className={refreshing ? "animate-spin" : ""}>↻</span>
            {refreshing ? "Refreshing..." : "Refresh cards"}
          </button>
        </div>

        <div className="mb-8 rounded-2xl border border-[#E6E8EB] bg-white p-5 shadow-sm">
          <p className="font-semibold text-[#173B5E]">
            Want to collect more stamps?
          </p>

          <p className="mt-1 text-sm leading-6 text-[#6D7C8D]">
            Visit a participating business and scan its loyalty QR code
            to join its rewards program.
          </p>
        </div>

        {!loading && error && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-white p-5">
            <p className="font-medium text-red-600">
              Something went wrong.
            </p>

            <p className="mt-2 text-sm text-[#6D7C8D]">
              {error}
            </p>
          </div>
        )}

        {loading && (
          <div className="rounded-2xl border border-[#E6E8EB] bg-white p-8 text-center">
            <p className="text-sm text-[#6D7C8D]">
              Loading your loyalty cards...
            </p>
          </div>
        )}

        {!loading && !error && cards.length === 0 && (
          <div className="rounded-2xl border border-[#E6E8EB] bg-white p-10 text-center">
            <div className="text-4xl text-[#C9A96E]">◇</div>

            <h2 className="mt-4 text-xl font-semibold text-[#173B5E]">
              No loyalty cards yet
            </h2>

            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#6D7C8D]">
              Your loyalty cards will appear here after you join a participating business.
            </p>
          </div>
        )}

        {!loading && cards.length > 0 && (
          <div className="grid gap-6 md:grid-cols-2">

            {cards.map((card) => {
              const brandColor = getSafeBrandColor(card.brand_color);
              const stamps = Math.max(0, card.current_stamps);
              const required = Math.max(1, card.stamps_required);
              const progress = Math.min(100, (stamps / required) * 100);
              const rewardReady = stamps >= required;
              const remaining = Math.max(0, required - stamps);
              const isRemoving = removingCardId === card.program_id;

              return (
                <section
                  key={`${card.customer_id}-${card.program_id}`}
                  className="overflow-hidden rounded-[24px] border border-[#E6E8EB] bg-white shadow-lg shadow-[#173B5E]/5"
                >

                  <div
                    className="relative overflow-hidden px-6 py-6 text-white"
                    style={{ backgroundColor: brandColor }}
                  >
                    <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full border border-white/10" />
                    <div className="absolute -right-4 -top-4 h-28 w-28 rounded-full border border-white/10" />

                    <div className="relative flex items-center gap-4">

                      {card.logo_url ? (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white p-2 shadow-md">
                          <img
                            src={card.logo_url}
                            alt={`${card.business_name} logo`}
                            className="h-full w-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/30 bg-white/10 text-2xl font-semibold">
                          {card.business_name.charAt(0).toUpperCase()}
                        </div>
                      )}

                      <div className="min-w-0">
                        <p className="text-xs font-medium uppercase tracking-[0.18em] text-white/65">
                          Loyalty membership
                        </p>

                        <h2 className="mt-1 truncate text-xl font-semibold">
                          {card.business_name}
                        </h2>

                        <p className="mt-1 text-sm text-white/75">
                          {card.program_name}
                        </p>
                      </div>
                    </div>

                    <div className="relative mt-7 flex items-end justify-between gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-wider text-white/65">
                          Your reward
                        </p>

                        <p className="mt-1 text-lg font-semibold">
                          {card.reward_name}
                        </p>
                      </div>

                      <div className="rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-right backdrop-blur-sm">
                        <p className="text-2xl font-bold tabular-nums">
                          {stamps}/{required}
                        </p>

                        <p className="text-[10px] uppercase tracking-wider text-white/70">
                          Stamps
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="p-6">

                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-sm font-medium text-[#6D7C8D]">
                        Stamp progress
                      </p>

                      <p className="text-sm font-semibold text-[#1D2D40]">
                        {Math.round(progress)}%
                      </p>
                    </div>

                    <div className="h-3 overflow-hidden rounded-full bg-[#E6E8EB]">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${progress}%`,
                          backgroundColor: brandColor,
                        }}
                      />
                    </div>

                    <div className="mt-6 grid grid-cols-5 gap-2 sm:grid-cols-10">
                      {Array.from(
                        { length: Math.min(required, 20) },
                        (_, index) => (
                          <div
                            key={index}
                            className="flex aspect-square items-center justify-center rounded-full border text-xs font-semibold"
                            style={
                              index < stamps
                                ? {
                                    borderColor: brandColor,
                                    backgroundColor: brandColor,
                                    color: "#FFFFFF",
                                  }
                                : {
                                    borderColor: "#E6E8EB",
                                    backgroundColor: "#FFFFFF",
                                    color: "#9CA3AF",
                                  }
                            }
                          >
                            {index < stamps ? "✓" : index + 1}
                          </div>
                        )
                      )}
                    </div>

                    {required > 20 && (
                      <p className="mt-2 text-xs text-[#6D7C8D]">
                        Showing the first 20 stamp positions.
                      </p>
                    )}

                    <div
                      className="mt-6 rounded-2xl p-4"
                      style={
                        rewardReady
                          ? {
                              backgroundColor: brandColor,
                              color: "#FFFFFF",
                            }
                          : {
                              backgroundColor: "#F5F4F0",
                              color: "#1D2D40",
                            }
                      }
                    >
                      {rewardReady ? (
                        <>
                          <p className="font-semibold">
                            Reward ready to redeem!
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

                          <p className="mt-1 text-sm text-[#6D7C8D]">
                            Keep collecting stamps to unlock{" "}
                            {card.reward_name}.
                          </p>
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveCard(card)}
                      disabled={removingCardId !== null}
                      className="mt-5 w-full rounded-xl border border-red-200 px-4 py-3 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isRemoving ? "Removing card..." : "Remove card"}
                    </button>

                    <p className="mt-3 text-center text-[10px] uppercase tracking-[0.18em] text-[#9CA3AF]">
                      Powered by FocuusAI
                    </p>
                  </div>
                </section>
              );
            })}
          </div>
        )}

        <p className="mt-10 text-center text-xs text-[#9CA3AF]">
          Your digital loyalty cards
        </p>

      </div>
    </main>
  );
}