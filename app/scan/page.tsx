
"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { createClient } from "@/lib/supabase/client";

type Business = {
  id: string;
  name: string;
};

type Membership = {
  business_id: string;
  role: string;
};

type Customer = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
};

type Program = {
  id: string;
  name: string;
  stamps_required: number;
  reward_name: string;
  active: boolean;
};

type Transaction = {
  id: string;
  transaction_type: "stamp" | "redeem" | "remove";
  amount: number;
  created_at: string;
};

export default function ScanPage() {
  const [supabase] = useState(() => createClient());

  // Keeps the same request ID when retrying an uncertain transaction.
  const pendingRequest = useRef<{
    signature: string;
    id: string;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [businessId, setBusinessId] = useState("");

  const [programs, setPrograms] = useState<Program[]>([]);
  const [programId, setProgramId] = useState("");

  const [search, setSearch] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);

  const [balance, setBalance] = useState(0);
  const [stampAmount, setStampAmount] = useState(1);
  const [removeAmount, setRemoveAmount] = useState(1);

  const [transactions, setTransactions] = useState<Transaction[]>([]);

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    async function loadPage() {
      setLoading(true);
      setError("");

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        window.location.href = "/login";
        return;
      }

      const { data: memberships, error: membershipError } =
        await supabase
          .from("business_members")
          .select("business_id, role")
          .eq("user_id", user.id);

      if (membershipError) {
        setError(membershipError.message);
        setLoading(false);
        return;
      }

      const allowedMemberships = (memberships || []).filter(
        (membership: Membership) =>
          membership.role === "owner" ||
          membership.role === "staff"
      );

      if (allowedMemberships.length === 0) {
        setError("You do not have permission to use the stamping page.");
        setLoading(false);
        return;
      }

      const businessIds = allowedMemberships.map(
        (membership: Membership) => membership.business_id
      );

      const { data: businessData, error: businessError } =
        await supabase
          .from("businesses")
          .select("id, name")
          .in("id", businessIds);

      if (businessError) {
        setError(businessError.message);
        setLoading(false);
        return;
      }

      const availableBusinesses = businessData || [];

      setBusinesses(availableBusinesses);

      if (availableBusinesses.length === 1) {
        setBusinessId(availableBusinesses[0].id);
      }

      setLoading(false);
    }

    loadPage();
  }, [supabase]);

  useEffect(() => {
    async function loadPrograms() {
      setPrograms([]);
      setProgramId("");
      setCustomer(null);
      setCustomers([]);
      setBalance(0);
      setTransactions([]);

      if (!businessId) return;

      const { data, error: programError } = await supabase
        .from("loyalty_programs")
        .select("id, name, stamps_required, reward_name, active")
        .eq("business_id", businessId)
        .eq("active", true)
        .order("created_at", { ascending: false });

      if (programError) {
        setError(programError.message);
        return;
      }

      setPrograms(data || []);

      if (data && data.length === 1) {
        setProgramId(data[0].id);
      }
    }

    loadPrograms();
  }, [businessId, supabase]);

  async function loadCustomerHistory(
    selectedCustomer: Customer,
    selectedProgramId: string
  ) {
    const { data, error: transactionError } = await supabase
      .from("stamp_transactions")
      .select("id, transaction_type, amount, created_at")
      .eq("customer_id", selectedCustomer.id)
      .eq("loyalty_program_id", selectedProgramId)
      .order("created_at", { ascending: false });

    if (transactionError) {
      setError(transactionError.message);
      return;
    }

    const history = (data || []) as Transaction[];

    const currentBalance = history.reduce((total, transaction) => {
      if (transaction.transaction_type === "stamp") {
        return total + transaction.amount;
      }

      return total - transaction.amount;
    }, 0);

    setTransactions(history);
    setBalance(currentBalance);
  }

  useEffect(() => {
    if (!customer || !programId) {
      setBalance(0);
      setTransactions([]);
      return;
    }

    loadCustomerHistory(customer, programId);
  }, [customer, programId, supabase]);

  async function searchCustomers(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setMessage("");
    setCustomer(null);
    setCustomers([]);
    setBalance(0);
    setTransactions([]);

    if (!businessId) {
      setError("Please select a business first.");
      return;
    }

    const term = search.trim().replace(/[,%()]/g, "");

    if (term.length < 2) {
      setError("Enter at least 2 characters to search.");
      return;
    }

    const { data, error: searchError } = await supabase
      .from("customers")
      .select("id, full_name, email, phone")
      .eq("business_id", businessId)
      .or(
        `full_name.ilike.%${term}%,email.ilike.%${term}%,phone.ilike.%${term}%`
      )
      .limit(10);

    if (searchError) {
      setError(searchError.message);
      return;
    }

    setCustomers(data || []);

    if (!data || data.length === 0) {
      setMessage("No customers found.");
    }
  }

  async function recordTransaction(
    type: "stamp" | "redeem" | "remove"
  ) {
    // Prevent rapid repeated clicks.
    if (processing) return;

    if (!customer || !programId) {
      setError("Select a customer and loyalty program first.");
      return;
    }

    const selectedProgram = programs.find(
      (program) => program.id === programId
    );

    if (!selectedProgram) {
      setError("Please select a valid loyalty program.");
      return;
    }

    const amount =
      type === "stamp"
        ? stampAmount
        : type === "redeem"
          ? selectedProgram.stamps_required
          : removeAmount;

    if (type === "stamp" && (amount < 1 || amount > 10)) {
      setError("You can award between 1 and 10 stamps.");
      return;
    }

    if (type === "remove" && (amount < 1 || amount > balance)) {
      setError("You cannot remove more stamps than the customer has.");
      return;
    }

    if (
      type === "redeem" &&
      balance < selectedProgram.stamps_required
    ) {
      setError("The customer does not have enough stamps.");
      return;
    }

    setProcessing(true);
    setError("");
    setMessage("");

    try {
      // Identify the exact transaction being requested.
      const signature = JSON.stringify({
        customerId: customer.id,
        programId,
        type,
        amount,
      });

      // Reuse the ID if the same request is retried.
      // Generate a new ID for a different transaction.
      if (
        !pendingRequest.current ||
        pendingRequest.current.signature !== signature
      ) {
        pendingRequest.current = {
          signature,
          id: crypto.randomUUID(),
        };
      }

      const requestId = pendingRequest.current.id;

      const { error: transactionError } = await supabase.rpc(
        "record_loyalty_transaction",
        {
          p_customer_id: customer.id,
          p_loyalty_program_id: programId,
          p_transaction_type: type,
          p_amount: amount,
          p_request_id: requestId,
        }
      );

      if (transactionError) {
        // Keep the request ID so an uncertain retry uses the same ID.
        setError(transactionError.message);
        return;
      }

      // The transaction was accepted. A future action gets a new ID.
      pendingRequest.current = null;

      setMessage(
        type === "stamp"
          ? `${amount} stamp(s) successfully awarded to ${customer.full_name}.`
          : type === "redeem"
            ? `Reward successfully redeemed for ${customer.full_name}.`
            : `${amount} stamp(s) successfully removed from ${customer.full_name}.`
      );

      await loadCustomerHistory(customer, programId);
    } catch {
      // Keep the pending request ID if the network response was uncertain.
      setError("Something went wrong. You can retry the same action safely.");
    } finally {
      setProcessing(false);
    }
  }

  const selectedProgram = programs.find(
    (program) => program.id === programId
  );

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f7f7f5] flex items-center justify-center">
        <p className="text-sm text-gray-500">
          Loading stamping system...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f7f5] px-5 py-10">
      <div className="mx-auto max-w-2xl">

        <div className="mb-8 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-gray-400">
              LOYALTY.
            </p>
            <h1 className="mt-2 text-3xl font-semibold text-gray-900">
              Staff stamping
            </h1>
            <p className="mt-2 text-sm text-gray-500">
              Manage customer stamps and rewards.
            </p>
          </div>

          <a
            href="/"
            className="rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50"
          >
            Dashboard
          </a>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div className="mb-5 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {message}
          </div>
        )}

        <div className="space-y-5">

          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">
              1. Select business
            </h2>

            <select
              value={businessId}
              onChange={(e) => {
                setBusinessId(e.target.value);
                setError("");
                setMessage("");
              }}
              className="mt-4 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900"
            >
              <option value="">Select a business</option>
              {businesses.map((business) => (
                <option key={business.id} value={business.id}>
                  {business.name}
                </option>
              ))}
            </select>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">
              2. Select loyalty program
            </h2>

            <select
              value={programId}
              onChange={(e) => {
                setProgramId(e.target.value);
                setMessage("");
                setError("");
              }}
              disabled={!businessId || programs.length === 0}
              className="mt-4 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 disabled:bg-gray-100"
            >
              <option value="">Select a program</option>
              {programs.map((program) => (
                <option key={program.id} value={program.id}>
                  {program.name} ({program.stamps_required} stamps)
                </option>
              ))}
            </select>

            {businessId && programs.length === 0 && (
              <p className="mt-3 text-sm text-gray-500">
                No active loyalty programs found.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">
              3. Find customer
            </h2>

            <form
              onSubmit={searchCustomers}
              className="mt-4 flex flex-col gap-3 sm:flex-row"
            >
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Customer name, email or phone"
                className="min-w-0 flex-1 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-gray-500"
              />

              <button
                type="submit"
                disabled={!businessId || processing}
                className="rounded-xl bg-gray-900 px-5 py-3 text-sm font-medium text-white hover:bg-gray-700 disabled:opacity-50"
              >
                Search
              </button>
            </form>

            {customers.length > 0 && (
              <div className="mt-4 space-y-2">
                {customers.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={processing}
                    onClick={() => {
                      setCustomer(item);
                      setCustomers([]);
                      setMessage("");
                      setError("");
                    }}
                    className="w-full rounded-xl border border-gray-200 p-4 text-left hover:bg-gray-50 disabled:opacity-50"
                  >
                    <p className="font-medium text-gray-900">
                      {item.full_name}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {item.email || item.phone || "No contact details"}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </section>

          {customer && selectedProgram && (
            <>
              <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <h2 className="text-lg font-semibold text-gray-900">
                  4. Customer loyalty card
                </h2>

                <div className="mt-5 rounded-2xl bg-gray-900 p-6 text-white">
                  <p className="text-sm text-gray-300">
                    {selectedProgram.name}
                  </p>

                  <h3 className="mt-3 text-2xl font-semibold">
                    {customer.full_name}
                  </h3>

                  <div className="mt-7 flex items-end justify-between">
                    <div>
                      <p className="text-sm text-gray-300">
                        Current stamps
                      </p>
                      <p className="mt-1 text-4xl font-semibold">
                        {balance}
                        <span className="text-lg text-gray-400">
                          {" "}/ {selectedProgram.stamps_required}
                        </span>
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-gray-300">Reward</p>
                      <p className="mt-1 text-sm font-medium">
                        {selectedProgram.reward_name}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-10 gap-1.5">
                    {Array.from(
                      { length: selectedProgram.stamps_required },
                      (_, index) => (
                        <div
                          key={index}
                          className={`flex aspect-square items-center justify-center rounded-full text-xs font-semibold ${
                            index < balance
                              ? "bg-white text-gray-900"
                              : "border border-gray-500 text-gray-500"
                          }`}
                        >
                          {index < balance ? "✓" : ""}
                        </div>
                      )
                    )}
                  </div>
                </div>

                <div className="mt-6">
                  <label className="block text-sm font-medium text-gray-700">
                    Number of stamps to award
                  </label>

                  <select
                    value={stampAmount}
                    onChange={(e) =>
                      setStampAmount(Number(e.target.value))
                    }
                    disabled={processing}
                    className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 disabled:bg-gray-100"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((amount) => (
                      <option key={amount} value={amount}>
                        {amount} {amount === 1 ? "stamp" : "stamps"}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={processing}
                  onClick={() => recordTransaction("stamp")}
                  className="mt-4 w-full rounded-xl bg-gray-900 px-4 py-3 text-sm font-medium text-white hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {processing ? "Processing..." : "Award stamps"}
                </button>

                <button
                  type="button"
                  disabled={
                    processing ||
                    balance < selectedProgram.stamps_required
                  }
                  onClick={() => recordTransaction("redeem")}
                  className="mt-3 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-medium text-gray-900 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {processing
                    ? "Processing..."
                    : `Redeem reward (${selectedProgram.stamps_required} stamps)`}
                </button>

                <div className="mt-6 border-t border-gray-200 pt-5">
                  <h3 className="text-sm font-semibold text-gray-900">
                    Correct an accidental award
                  </h3>

                  <p className="mt-1 text-xs leading-5 text-gray-500">
                    Remove stamps from this customer's current balance.
                    This action is recorded in the transaction history.
                  </p>

                  <label className="mt-4 block text-sm font-medium text-gray-700">
                    Number of stamps to remove
                  </label>

                  <select
                    value={removeAmount}
                    onChange={(e) =>
                      setRemoveAmount(Number(e.target.value))
                    }
                    disabled={processing || balance < 1}
                    className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 disabled:bg-gray-100"
                  >
                    {Array.from(
                      { length: Math.min(balance, 10) },
                      (_, index) => index + 1
                    ).map((amount) => (
                      <option key={amount} value={amount}>
                        {amount} {amount === 1 ? "stamp" : "stamps"}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={processing || balance < 1}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Are you sure you want to remove ${removeAmount} stamp(s) from ${customer.full_name}?`
                        )
                      ) {
                        recordTransaction("remove");
                      }
                    }}
                    className="mt-3 w-full rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {processing ? "Processing..." : "Remove stamps"}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={processing}
                  onClick={() => {
                    setCustomer(null);
                    setBalance(0);
                    setTransactions([]);
                    setMessage("");
                    setError("");
                  }}
                  className="mt-5 w-full text-sm text-gray-500 hover:text-gray-900 disabled:opacity-50"
                >
                  Select another customer
                </button>
              </section>

              <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                <h2 className="text-lg font-semibold text-gray-900">
                  5. Transaction history
                </h2>

                {transactions.length === 0 ? (
                  <p className="mt-4 text-sm text-gray-500">
                    No transactions recorded for this program.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-gray-100">
                    {transactions.map((transaction) => {
                      const isAward =
                        transaction.transaction_type === "stamp";

                      const isRemoval =
                        transaction.transaction_type === "remove";

                      return (
                        <div
                          key={transaction.id}
                          className="flex items-center justify-between py-3"
                        >
                          <div>
                            <p className="text-sm font-medium text-gray-900">
                              {isAward
                                ? "Stamps awarded"
                                : isRemoval
                                  ? "Stamps removed"
                                  : "Reward redeemed"}
                            </p>

                            <p className="mt-1 text-xs text-gray-500">
                              {new Date(
                                transaction.created_at
                              ).toLocaleString()}
                            </p>
                          </div>

                          <span
                            className={`text-sm font-semibold ${
                              isAward
                                ? "text-green-700"
                                : "text-red-600"
                            }`}
                          >
                            {isAward ? "+" : "-"}
                            {transaction.amount}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </div>

        <p className="mt-8 text-center text-xs text-gray-400">
          Loyalty · Staff tools
        </p>
      </div>
    </main>
  );
}
