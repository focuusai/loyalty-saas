
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import InteractiveRewardsPreview from "@/components/InteractiveRewardsPreview";

type Business = {
  id: string;
  name: string;
  email: string | null;
  location: string | null;
  brand_color: string | null;
  logo_url: string | null;
};

type Customer = {
  id: string;
  business_id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  created_at: string;
};

type LoyaltyProgram = {
  id: string;
  business_id: string;
  name: string;
  stamps_required: number;
  reward_name: string;
  active: boolean;
  created_at: string;
};

type StaffMember = {
  id: string;
  user_id: string;
  full_name: string | null;
  email: string | null;
  role: string;
  created_at: string;
};

type Section =
  | "Dashboard"
  | "Loyalty Programs"
  | "Customers"
  | "Staff"
  | "Settings"
  | "Preview Rewards";

export default function Home() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());

  const [activeSection, setActiveSection] = useState<Section>("Dashboard");

  const [business, setBusiness] = useState<Business | null>(null);
  const [businessRole, setBusinessRole] = useState<string>("");

  const [businessName, setBusinessName] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [businessLocation, setBusinessLocation] = useState("");

  const [brandColor, setBrandColor] = useState("#173B5E");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");

  const [programs, setPrograms] = useState<LoyaltyProgram[]>([]);
  const [programName, setProgramName] = useState("");
  const [stampsRequired, setStampsRequired] = useState("10");
  const [rewardName, setRewardName] = useState("");

  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [addingProgram, setAddingProgram] = useState(false);
  const [addingStaff, setAddingStaff] = useState(false);

  const [updatingProgramId, setUpdatingProgramId] = useState<string | null>(null);
  const [deletingProgramId, setDeletingProgramId] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // LOAD BUSINESS
  useEffect(() => {
    async function loadBusiness() {
      try {
        setLoading(true);
        setErrorMessage("");

        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError || !user) {
          router.replace("/login");
          return;
        }

        const { data: membership, error: membershipError } =
          await supabase
            .from("business_members")
            .select("business_id, role")
            .eq("user_id", user.id)
            .limit(1)
            .maybeSingle();

        if (membershipError) throw membershipError;

        if (!membership) {
          throw new Error("Your account is not connected to a business.");
        }

        const { data: businessData, error: businessError } =
          await supabase
            .from("businesses")
            .select("id, name, email, location, brand_color, logo_url")
            .eq("id", membership.business_id)
            .single();

        if (businessError) throw businessError;

        setBusinessRole(membership.role);
        setBusiness(businessData);

        setBusinessName(businessData.name);
        setBusinessEmail(businessData.email ?? "");
        setBusinessLocation(businessData.location ?? "");

        setBrandColor(businessData.brand_color || "#173B5E");
        setLogoUrl(businessData.logo_url ?? null);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "Could not load your business."
        );
      } finally {
        setLoading(false);
      }
    }

    loadBusiness();
  }, [router, supabase]);

  // LOAD CUSTOMERS
  async function loadCustomers() {
    if (!business) return;

    const { data, error } = await supabase
      .from("customers")
      .select("id, business_id, full_name, email, phone, created_at")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    setCustomers(data ?? []);
  }

  useEffect(() => {
    if (business) loadCustomers();
  }, [business]);

  // ADD CUSTOMER
  async function addCustomer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!business || !customerName.trim()) return;

    setAddingCustomer(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const { data, error } = await supabase
        .from("customers")
        .insert({
          business_id: business.id,
          full_name: customerName.trim(),
          email: customerEmail.trim() || null,
          phone: customerPhone.trim() || null,
        })
        .select("id, business_id, full_name, email, phone, created_at")
        .single();

      if (error) throw error;

      setCustomers((previous) => [data, ...previous]);
      setCustomerName("");
      setCustomerEmail("");
      setCustomerPhone("");
      setSuccessMessage("Customer added successfully.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not add customer."
      );
    } finally {
      setAddingCustomer(false);
    }
  }

  // LOAD LOYALTY PROGRAMS
  async function loadPrograms() {
    if (!business) return;

    const { data, error } = await supabase
      .from("loyalty_programs")
      .select("id, business_id, name, stamps_required, reward_name, active, created_at")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    setPrograms(data ?? []);
  }

  useEffect(() => {
    if (business) loadPrograms();
  }, [business]);

  // CREATE LOYALTY PROGRAM
  async function addProgram(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!business || !programName.trim() || !rewardName.trim()) return;

    const stampNumber = Number(stampsRequired);

    if (!Number.isInteger(stampNumber) || stampNumber < 1) {
      setErrorMessage("Required stamps must be a positive whole number.");
      return;
    }

    setAddingProgram(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const { data, error } = await supabase
        .from("loyalty_programs")
        .insert({
          business_id: business.id,
          name: programName.trim(),
          stamps_required: stampNumber,
          reward_name: rewardName.trim(),
          active: true,
        })
        .select("id, business_id, name, stamps_required, reward_name, active, created_at")
        .single();

      if (error) throw error;

      setPrograms((previous) => [data, ...previous]);
      setProgramName("");
      setStampsRequired("10");
      setRewardName("");
      setSuccessMessage("Loyalty program created successfully.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not create loyalty program."
      );
    } finally {
      setAddingProgram(false);
    }
  }

  // ACTIVATE / DEACTIVATE PROGRAM
  async function toggleProgram(program: LoyaltyProgram) {
    if (!business) return;

    setUpdatingProgramId(program.id);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const { error } = await supabase
        .from("loyalty_programs")
        .update({ active: !program.active })
        .eq("id", program.id)
        .eq("business_id", business.id);

      if (error) throw error;

      setPrograms((previous) =>
        previous.map((item) =>
          item.id === program.id
            ? { ...item, active: !program.active }
            : item
        )
      );

      setSuccessMessage(
        program.active ? "Program deactivated." : "Program activated."
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not update program."
      );
    } finally {
      setUpdatingProgramId(null);
    }
  }

  // DELETE PROGRAM
  async function deleteProgram(program: LoyaltyProgram) {
    if (!business) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${program.name}"?`
    );

    if (!confirmed) return;

    setDeletingProgramId(program.id);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const { error } = await supabase
        .from("loyalty_programs")
        .delete()
        .eq("id", program.id)
        .eq("business_id", business.id);

      if (error) throw error;

      setPrograms((previous) =>
        previous.filter((item) => item.id !== program.id)
      );

      setSuccessMessage("Program deleted successfully.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not delete program."
      );
    } finally {
      setDeletingProgramId(null);
    }
  }

  // LOAD STAFF
  async function loadStaff() {
    if (!business) return;

    const { data, error } = await supabase
      .from("business_members")
      .select("id, user_id, full_name, email, role, created_at")
      .eq("business_id", business.id)
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    setStaff(data ?? []);
  }

  useEffect(() => {
    if (business) loadStaff();
  }, [business]);

  // INVITE STAFF
  async function inviteStaff(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!staffName.trim() || !staffEmail.trim()) return;

    setAddingStaff(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const response = await fetch("/api/staff/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: staffName.trim(),
          email: staffEmail.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not invite staff member.");
      }

      setStaffName("");
      setStaffEmail("");
      await loadStaff();
      setSuccessMessage(result.message);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not invite staff member."
      );
    } finally {
      setAddingStaff(false);
    }
  }

  // SAVE BUSINESS
  async function saveBusiness() {
    if (!business) return;

    setSaving(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const { error } = await supabase
        .from("businesses")
        .update({
          name: businessName.trim(),
          email: businessEmail.trim(),
          location: businessLocation.trim(),
        })
        .eq("id", business.id);

      if (error) throw error;

      setBusiness({
        ...business,
        name: businessName.trim(),
        email: businessEmail.trim(),
        location: businessLocation.trim(),
      });

      setSuccessMessage("Business details saved successfully.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not save your business details."
      );
    } finally {
      setSaving(false);
    }
  }

  // LOGOUT
  async function handleLogout() {
    setLoggingOut(true);

    const { error } = await supabase.auth.signOut();

    if (error) {
      setErrorMessage(error.message);
      setLoggingOut(false);
      return;
    }

    router.replace("/login");
    router.refresh();
  }

  const isOwner = businessRole === "owner";
  const canManageBusiness =
    businessRole === "owner" || businessRole === "manager";

  const navigation: { name: Section; icon: string }[] = [
    { name: "Dashboard", icon: "⌂" },
    ...(canManageBusiness
      ? [
          { name: "Loyalty Programs" as Section, icon: "◇" },
          { name: "Customers" as Section, icon: "♙" },
          { name: "Preview Rewards" as Section, icon: "▣" },
          { name: "Settings" as Section, icon: "⚙" },
        ]
      : []),
    ...(isOwner ? [{ name: "Staff" as Section, icon: "♧" }] : []),
  ];

  const cardClass =
    "rounded-2xl border border-gray-200 bg-white p-5 shadow-sm";

  const inputClass =
    "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-gray-500";

  const primaryButton =
    "rounded-xl bg-gray-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-gray-700 disabled:opacity-50";

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f7f5]">
        <p className="text-sm text-gray-500">Loading your business...</p>
      </div>
    );
  }

  if (!business) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f7f5] p-5">
        <div className="max-w-md rounded-2xl border border-red-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-gray-900">
            Could not load your business
          </h2>
          <p className="mt-3 text-sm text-red-600">
            {errorMessage || "No business record was found."}
          </p>
          <button
            onClick={handleLogout}
            className="mt-5 rounded-xl bg-gray-900 px-4 py-3 text-sm text-white"
          >
            Log out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f7f5] text-gray-900 md:flex">
      {/* SIDEBAR */}
      <aside className="w-full border-b border-gray-200 bg-white p-5 md:min-h-screen md:w-64 md:border-b-0 md:border-r">
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight">
            loyalty<span className="text-gray-400">.</span>
          </h1>
          <p className="mt-1 text-xs text-gray-400">BUSINESS MANAGEMENT</p>
        </div>

        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
          Workspace
        </p>

        <nav className="flex flex-wrap gap-2 md:flex-col">
          {navigation.map((item) => (
            <button
              key={item.name}
              onClick={() => {
                setActiveSection(item.name);
                setErrorMessage("");
                setSuccessMessage("");
              }}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition ${
                activeSection === item.name
                  ? "bg-gray-900 text-white"
                  : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <span className="text-lg">{item.icon}</span>
              {item.name}
            </button>
          ))}
        </nav>

        <div className="mt-8 hidden rounded-2xl bg-gray-50 p-4 md:block">
          <p className="text-xs text-gray-400">CURRENT BUSINESS</p>
          <p className="mt-2 font-semibold">{business.name}</p>
          <p className="mt-1 text-xs text-gray-400">
            {business.location || "No location set"}
          </p>
        </div>

        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="mt-8 w-full rounded-xl border border-gray-200 px-4 py-3 text-left text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
        >
          {loggingOut ? "Logging out..." : "↪ Log out"}
        </button>
      </aside>

      {/* MAIN CONTENT */}
      <main className="min-w-0 flex-1 p-5 md:p-10">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-gray-400">
              Workspace / {activeSection}
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight">
              {activeSection}
            </h2>
          </div>

          <div className="rounded-full border border-gray-200 bg-white px-4 py-2 text-sm">
            <span className="mr-2 inline-block h-2 w-2 rounded-full bg-green-500" />
            Connected to Supabase
          </div>
        </header>

        {errorMessage && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {errorMessage}
          </div>
        )}

        {successMessage && (
          <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
            {successMessage}
          </div>
        )}

        {/* DASHBOARD */}
        {activeSection === "Dashboard" && (
          businessRole === "staff" ? (
            <div className="max-w-2xl space-y-6">
              <div>
                <h3 className="text-xl font-semibold">
                  Welcome to {business.name}
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  You are signed in as a staff member.
                </p>
              </div>

              <div className={cardClass}>
                <h3 className="text-lg font-semibold">Staff workspace</h3>
                <p className="mt-2 text-sm text-gray-500">
                  Use the scanner to find customers, award stamps and process rewards.
                </p>
                <button
                  onClick={() => router.push("/scan")}
                  className={`${primaryButton} mt-5`}
                >
                  Open Staff Scanner →
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-semibold">Welcome back!</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Welcome to {business.name}.
                </p>
              </div>

              <div className={cardClass}>
                <p className="text-sm text-gray-500">Your business</p>
                <h3 className="mt-3 text-2xl font-bold">{business.name}</h3>
                <p className="mt-2 text-sm text-gray-500">
                  {business.email || "No business email"}
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  {business.location || "No location set"}
                </p>
                <button
                  onClick={() => setActiveSection("Settings")}
                  className="mt-5 rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium hover:bg-gray-50"
                >
                  Edit business details →
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {[
                  "Customers",
                  "Loyalty Programs",
                  ...(isOwner ? ["Staff"] : []),
                ].map((item) => (
                  <button
                    key={item}
                    onClick={() => setActiveSection(item as Section)}
                    className={`${cardClass} text-left transition hover:border-gray-400`}
                  >
                    <p className="font-semibold">{item}</p>
                    <p className="mt-2 text-sm text-gray-500">
                      {item === "Customers"
                        ? `${customers.length} registered customers.`
                        : item === "Loyalty Programs"
                          ? `${programs.length} loyalty programs created.`
                          : `${staff.length} staff members.`}
                    </p>
                  </button>
                ))}
              </div>

              <div className={cardClass}>
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h3 className="font-semibold">Customer experience</h3>
                    <p className="mt-1 text-sm text-gray-500">
                      See how your loyalty rewards appear to customers.
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveSection("Preview Rewards")}
                    className={primaryButton}
                  >
                    Preview Customer Rewards →
                  </button>
                </div>
              </div>
            </div>
          )
        )}

        {/* LOYALTY PROGRAMS */}
        {canManageBusiness && activeSection === "Loyalty Programs" && (
          <div className="space-y-6">
            <div className={cardClass}>
              <div className="mb-5">
                <h3 className="text-lg font-semibold">Create Loyalty Program</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Create a new reward system for your customers.
                </p>
              </div>

              <form onSubmit={addProgram} className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Program Name
                  </label>
                  <input
                    required
                    value={programName}
                    onChange={(e) => setProgramName(e.target.value)}
                    placeholder="e.g. Coffee Rewards"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Required Stamps
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    step="1"
                    value={stampsRequired}
                    onChange={(e) => setStampsRequired(e.target.value)}
                    placeholder="e.g. 10"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Reward
                  </label>
                  <input
                    required
                    value={rewardName}
                    onChange={(e) => setRewardName(e.target.value)}
                    placeholder="e.g. 1 Free Coffee"
                    className={inputClass}
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={addingProgram}
                    className={primaryButton}
                  >
                    {addingProgram ? "Creating..." : "+ Create Program"}
                  </button>
                </div>
              </form>
            </div>

            <div className={cardClass}>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">Your Loyalty Programs</h3>
                  <p className="mt-1 text-sm text-gray-500">
                    {programs.length} programs created
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadPrograms}
                  className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium hover:bg-gray-50"
                >
                  ↻ Refresh
                </button>
              </div>

              {programs.length === 0 ? (
                <div className="rounded-xl bg-gray-50 p-8 text-center">
                  <p className="font-medium text-gray-700">
                    No loyalty programs yet
                  </p>
                  <p className="mt-2 text-sm text-gray-400">
                    Create your first program using the form above.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {programs.map((program) => (
                    <div
                      key={program.id}
                      className="rounded-xl border border-gray-200 bg-white p-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h4 className="font-semibold text-gray-900">
                            {program.name}
                          </h4>
                          <p className="mt-1 text-sm text-gray-500">
                            {program.reward_name}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            program.active
                              ? "bg-green-50 text-green-700"
                              : "bg-gray-100 text-gray-500"
                          }`}
                        >
                          {program.active ? "Active" : "Inactive"}
                        </span>
                      </div>

                      <div className="mt-5 rounded-xl bg-gray-50 p-4">
                        <p className="text-xs text-gray-400">REQUIRED STAMPS</p>
                        <p className="mt-1 text-2xl font-bold">
                          {program.stamps_required}
                        </p>
                        <p className="mt-1 text-sm text-gray-500">
                          stamps to unlock reward
                        </p>
                      </div>

                      <div className="mt-5 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={
                            updatingProgramId === program.id ||
                            deletingProgramId === program.id
                          }
                          onClick={() => toggleProgram(program)}
                          className="rounded-xl border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
                        >
                          {updatingProgramId === program.id
                            ? "Updating..."
                            : program.active
                              ? "Deactivate"
                              : "Activate"}
                        </button>

                        <button
                          type="button"
                          disabled={
                            deletingProgramId === program.id ||
                            updatingProgramId === program.id
                          }
                          onClick={() => deleteProgram(program)}
                          className="rounded-xl border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                        >
                          {deletingProgramId === program.id
                            ? "Deleting..."
                            : "Delete"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* CUSTOMERS */}
        {canManageBusiness && activeSection === "Customers" && (
          <div className="space-y-6">
            <div className={cardClass}>
              <div className="mb-5">
                <h3 className="text-lg font-semibold">Add Customer</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Register a new customer to your business.
                </p>
              </div>

              <form onSubmit={addCustomer} className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Full Name
                  </label>
                  <input
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter customer name"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Email
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="customer@example.com"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Phone Number
                  </label>
                  <input
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Enter phone number"
                    className={inputClass}
                  />
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={addingCustomer}
                    className={primaryButton}
                  >
                    {addingCustomer ? "Adding..." : "+ Add Customer"}
                  </button>
                </div>
              </form>
            </div>

            <div className={cardClass}>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">Customer List</h3>
                  <p className="mt-1 text-sm text-gray-500">
                    {customers.length} registered customers
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadCustomers}
                  className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium hover:bg-gray-50"
                >
                  ↻ Refresh
                </button>
              </div>

              {customers.length === 0 ? (
                <div className="rounded-xl bg-gray-50 p-8 text-center">
                  <p className="font-medium text-gray-700">No customers yet</p>
                  <p className="mt-2 text-sm text-gray-400">
                    Add your first customer using the form above.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 text-gray-400">
                        <th className="px-3 py-4 font-medium">Customer</th>
                        <th className="px-3 py-4 font-medium">Email</th>
                        <th className="px-3 py-4 font-medium">Phone</th>
                        <th className="px-3 py-4 font-medium">Date Added</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((customer) => (
                        <tr
                          key={customer.id}
                          className="border-b border-gray-100 last:border-0"
                        >
                          <td className="px-3 py-4 font-medium text-gray-900">
                            {customer.full_name}
                          </td>
                          <td className="px-3 py-4 text-gray-500">
                            {customer.email || "—"}
                          </td>
                          <td className="px-3 py-4 text-gray-500">
                            {customer.phone || "—"}
                          </td>
                          <td className="px-3 py-4 text-gray-500">
                            {new Date(customer.created_at).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STAFF */}
        {isOwner && activeSection === "Staff" && (
          <div className="space-y-6">
            <div className={cardClass}>
              <div className="mb-5">
                <h3 className="text-lg font-semibold">Invite Staff Member</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Send an email invitation to an employee.
                </p>
              </div>

              <form onSubmit={inviteStaff} className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Full Name
                  </label>
                  <input
                    required
                    value={staffName}
                    onChange={(e) => setStaffName(e.target.value)}
                    placeholder="Enter employee name"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Email Address
                  </label>
                  <input
                    required
                    type="email"
                    value={staffEmail}
                    onChange={(e) => setStaffEmail(e.target.value)}
                    placeholder="employee@example.com"
                    className={inputClass}
                  />
                </div>

                <div>
                  <button
                    type="submit"
                    disabled={addingStaff}
                    className={primaryButton}
                  >
                    {addingStaff ? "Sending invitation..." : "+ Invite Staff"}
                  </button>
                </div>
              </form>
            </div>

            <div className={cardClass}>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">Your Staff</h3>
                  <p className="mt-1 text-sm text-gray-500">
                    {staff.length} business members
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadStaff}
                  className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium hover:bg-gray-50"
                >
                  ↻ Refresh
                </button>
              </div>

              {staff.length === 0 ? (
                <div className="rounded-xl bg-gray-50 p-8 text-center">
                  <p className="font-medium text-gray-700">
                    No staff members yet
                  </p>
                  <p className="mt-2 text-sm text-gray-400">
                    Invite your first employee using the form above.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-gray-200 text-gray-400">
                        <th className="px-3 py-4 font-medium">Employee</th>
                        <th className="px-3 py-4 font-medium">Email</th>
                        <th className="px-3 py-4 font-medium">Role</th>
                        <th className="px-3 py-4 font-medium">Date Added</th>
                      </tr>
                    </thead>
                    <tbody>
                      {staff.map((member) => (
                        <tr
                          key={member.id}
                          className="border-b border-gray-100 last:border-0"
                        >
                          <td className="px-3 py-4 font-medium text-gray-900">
                            {member.full_name || "Unnamed"}
                          </td>
                          <td className="px-3 py-4 text-gray-500">
                            {member.email || "—"}
                          </td>
                          <td className="px-3 py-4">
                            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-600">
                              {member.role}
                            </span>
                          </td>
                          <td className="px-3 py-4 text-gray-500">
                            {new Date(member.created_at).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* INTERACTIVE PREVIEW REWARDS */}
        {canManageBusiness && activeSection === "Preview Rewards" && (
          <InteractiveRewardsPreview
            businessName={business.name}
            businessLocation={business.location}
            programs={programs}
            brandColor={brandColor}
            logoUrl={logoUrl}
            onBack={() => setActiveSection("Dashboard")}
            onManage={() => setActiveSection("Loyalty Programs")}
          />
        )}

        {/* SETTINGS */}
        {canManageBusiness && activeSection === "Settings" && (
          <div className="max-w-2xl space-y-6">
            <div className={cardClass}>
              <h3 className="text-lg font-semibold">Business Information</h3>
              <p className="mb-6 mt-1 text-sm text-gray-500">
                These details are saved in your Supabase database.
              </p>

              <div className="space-y-5">
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Business Name
                  </label>
                  <input
                    className={inputClass}
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Business Email
                  </label>
                  <input
                    className={inputClass}
                    type="email"
                    value={businessEmail}
                    onChange={(e) => setBusinessEmail(e.target.value)}
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Location
                  </label>
                  <input
                    className={inputClass}
                    value={businessLocation}
                    onChange={(e) => setBusinessLocation(e.target.value)}
                  />
                </div>

                <button
                  onClick={saveBusiness}
                  disabled={saving}
                  className={primaryButton}
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>

            {/* BRANDING PREVIEW */}
            <div className={cardClass}>
              <h3 className="text-lg font-semibold">Café Branding</h3>
              <p className="mt-1 text-sm text-gray-500">
                Your saved café logo and colour are used on customer-facing pages and rewards previews.
              </p>

              <div className="mt-5 flex items-center gap-4">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={`${business.name} logo`}
                    className="h-16 w-16 rounded-xl border border-gray-200 bg-white object-contain p-2"
                  />
                ) : (
                  <div
                    className="flex h-16 w-16 items-center justify-center rounded-xl text-2xl font-semibold text-white"
                    style={{ backgroundColor: brandColor }}
                  >
                    {business.name.charAt(0).toUpperCase()}
                  </div>
                )}

                <div>
                  <p className="font-semibold">{business.name}</p>
                  <p className="mt-1 text-xs text-gray-500">
                    Saved brand identity
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <span
                      className="h-5 w-5 rounded-full border border-gray-200"
                      style={{ backgroundColor: brandColor }}
                    />
                    <span className="text-xs text-gray-500">
                      {brandColor}
                    </span>
                  </div>
                </div>
              </div>

              {!isOwner && (
                <p className="mt-4 text-xs text-gray-400">
                  Only the business owner can change branding.
                </p>
              )}
            </div>

            <div className={cardClass}>
              <h3 className="font-semibold">Business ID</h3>
              <p className="mt-2 break-all text-sm text-gray-500">
                {business.id}
              </p>
            </div>
          </div>
        )}

        <footer className="mt-12 border-t border-gray-200 pt-5 text-xs text-gray-400">
          Loyalty SaaS · Development Version
        </footer>
      </main>
    </div>
  );
}
