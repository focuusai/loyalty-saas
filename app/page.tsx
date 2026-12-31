
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import InteractiveRewardsPreview from "@/components/InteractiveRewardsPreview";
import BusinessQRCode from "@/components/BusinessQRCode";

type Business = {
  id: string;
  name: string;
  email: string | null;
  location: string | null;
  brand_color: string;
  logo_url: string | null;
};

type BusinessRole = "owner" | "manager" | "staff";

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
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [business, setBusiness] = useState<Business | null>(null);
  const [businessRole, setBusinessRole] = useState<BusinessRole | null>(null);

  const [businessName, setBusinessName] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [businessLocation, setBusinessLocation] = useState("");

  // CAFÉ BRANDING
  const [brandColor, setBrandColor] = useState("#173B5E");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [savingBranding, setSavingBranding] = useState(false);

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

  const isStaff = businessRole === "staff";
  const isOwner = businessRole === "owner";
  const canManageBusiness =
    businessRole === "owner" || businessRole === "manager";

  // LOAD BUSINESS AND MEMBER ROLE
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

        setBusinessRole(membership.role as BusinessRole);

        const { data: businessData, error: businessError } =
          await supabase
            .from("businesses")
            .select("id, name, email, location, brand_color, logo_url")
            .eq("id", membership.business_id)
            .single();

        if (businessError) throw businessError;

        const loadedBusiness: Business = {
          ...businessData,
          brand_color: businessData.brand_color || "#173B5E",
          logo_url: businessData.logo_url || null,
        };

        setBusiness(loadedBusiness);
        setBusinessName(loadedBusiness.name);
        setBusinessEmail(loadedBusiness.email ?? "");
        setBusinessLocation(loadedBusiness.location ?? "");
        setBrandColor(loadedBusiness.brand_color);
        setLogoUrl(loadedBusiness.logo_url);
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
    if (business && canManageBusiness) {
      loadCustomers();
    }
  }, [business, canManageBusiness]);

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
      .select(
        "id, business_id, name, stamps_required, reward_name, active, created_at"
      )
      .eq("business_id", business.id)
      .order("created_at", { ascending: false });

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    setPrograms(data ?? []);
  }

  useEffect(() => {
    if (business && canManageBusiness) {
      loadPrograms();
    }
  }, [business, canManageBusiness]);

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
        .select(
          "id, business_id, name, stamps_required, reward_name, active, created_at"
        )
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
    if (!business || !isOwner) return;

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
    if (business && isOwner) {
      loadStaff();
    }
  }, [business, isOwner]);

  // INVITE STAFF
  async function inviteStaff(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!isOwner || !staffName.trim() || !staffEmail.trim()) return;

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

  // SAVE BUSINESS DETAILS
  async function saveBusiness() {
    if (!business || !canManageBusiness) return;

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

  // SAVE BRAND COLOUR
  async function saveBranding() {
    if (!business || !isOwner) return;

    if (!/^#[0-9A-Fa-f]{6}$/.test(brandColor)) {
      setErrorMessage("Please select a valid brand colour.");
      return;
    }

    setSavingBranding(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const { error } = await supabase
        .from("businesses")
        .update({ brand_color: brandColor })
        .eq("id", business.id);

      if (error) throw error;

      setBusiness({
        ...business,
        brand_color: brandColor,
      });

      setSuccessMessage("Café brand colour saved successfully.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not save the brand colour."
      );
    } finally {
      setSavingBranding(false);
    }
  }

  // UPLOAD CAFÉ LOGO
  async function uploadLogo() {
    if (!business || !isOwner || !logoFile) return;

    setErrorMessage("");
    setSuccessMessage("");

    if (!logoFile.type.startsWith("image/")) {
      setErrorMessage("Please select an image file.");
      return;
    }

    if (logoFile.size > 5 * 1024 * 1024) {
      setErrorMessage("Your logo must be smaller than 5 MB.");
      return;
    }

    setUploadingLogo(true);

    try {
      const extension = logoFile.name.split(".").pop()?.toLowerCase() || "png";
      const filePath = `${business.id}/logo-${Date.now()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("business-logos")
        .upload(filePath, logoFile, {
          cacheControl: "3600",
          contentType: logoFile.type,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from("business-logos")
        .getPublicUrl(filePath);

      const newLogoUrl = publicUrlData.publicUrl;

      const { error: updateError } = await supabase
        .from("businesses")
        .update({ logo_url: newLogoUrl })
        .eq("id", business.id);

      if (updateError) throw updateError;

      setLogoUrl(newLogoUrl);
      setBusiness({
        ...business,
        logo_url: newLogoUrl,
      });
      setLogoFile(null);

      const fileInput = document.getElementById(
        "cafe-logo-upload"
      ) as HTMLInputElement | null;

      if (fileInput) fileInput.value = "";

      setSuccessMessage("Café logo uploaded successfully.");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Could not upload the café logo."
      );
    } finally {
      setUploadingLogo(false);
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

  // CHANGE SECTION
  function navigateToSection(section: Section) {
    setActiveSection(section);
    setIsMobileMenuOpen(false);
    setErrorMessage("");
    setSuccessMessage("");
  }

  // NAVIGATION BASED ON ROLE
  const allNavigation: { name: Section; icon: string }[] = [
    { name: "Dashboard", icon: "⌂" },
    { name: "Loyalty Programs", icon: "◇" },
    { name: "Customers", icon: "♙" },
    { name: "Staff", icon: "♧" },
    { name: "Preview Rewards", icon: "▣" },
    { name: "Settings", icon: "⚙" },
  ];

  const navigation = allNavigation.filter((item) => {
    if (item.name === "Dashboard") return true;
    if (item.name === "Staff") return isOwner;
    return canManageBusiness;
  });

  // DESIGN SYSTEM
  const cardClass =
    "rounded-2xl border border-[#E6E8EB] bg-white p-5 shadow-[0_4px_20px_rgba(16,40,68,0.045)]";

  const inputClass =
    "w-full rounded-xl border border-[#E6E8EB] bg-white px-4 py-3 text-sm text-[#1D2D40] outline-none transition placeholder:text-[#94A3B8] focus:border-[#245783] focus:ring-2 focus:ring-[#245783]/10";

  const primaryButton =
    "rounded-xl bg-[#173B5E] px-4 py-3 text-sm font-medium text-white transition hover:bg-[#245783] disabled:cursor-not-allowed disabled:opacity-50";

  const secondaryButton =
    "rounded-xl border border-[#E6E8EB] bg-white px-4 py-2 text-sm font-medium text-[#173B5E] transition hover:border-[#C9A96E] hover:bg-[#F5F4F0]";

  const activeProgramCount = programs.filter((program) => program.active).length;
  const inactiveProgramCount = programs.length - activeProgramCount;

  // LOADING
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F4F0]">
        <div className="text-center">
          <div className="mx-auto mb-4 h-9 w-9 animate-spin rounded-full border-4 border-[#E6E8EB] border-t-[#173B5E]" />
          <p className="text-sm text-[#6D7C8D]">Loading your business...</p>
        </div>
      </div>
    );
  }

  // BUSINESS ERROR
  if (!business) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F4F0] p-5">
        <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-[#1D2D40]">
            Could not load your business
          </h2>

          <p className="mt-3 text-sm text-red-600">
            {errorMessage || "No business record was found."}
          </p>

          <button
            onClick={handleLogout}
            className="mt-5 rounded-xl bg-[#173B5E] px-4 py-3 text-sm text-white transition hover:bg-[#245783]"
          >
            Log out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F4F0] p-3 text-[#1D2D40] sm:p-5 md:p-6">
      <div className="mx-auto flex min-h-[calc(100vh-24px)] max-w-[1800px] flex-col gap-4 md:min-h-[calc(100vh-48px)] md:flex-row md:gap-5">

        {/* MOBILE MENU */}
        <div className="relative z-30 md:hidden">
          <div className="flex items-center justify-between rounded-[22px] border border-[#31506D] bg-[#173B5E] px-5 py-4 text-white shadow-[0_12px_30px_rgba(16,40,68,0.20)]">
            <div>
              <h1 className="text-[25px] font-semibold leading-none tracking-[-1.5px]">
                focuusai<span className="text-[#C9A96E]">.</span>
              </h1>
              <p className="mt-2 text-[9px] font-semibold tracking-[0.22em] text-[#C0D0E0]">
                BUSINESS PLATFORM
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((open) => !open)}
              aria-expanded={isMobileMenuOpen}
              aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
              className="flex items-center gap-3 rounded-xl border border-[#55718D] bg-[#245783] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#2D6595]"
            >
              <span>{isMobileMenuOpen ? "Close" : "Menu"}</span>
              <span className="text-lg leading-none">
                {isMobileMenuOpen ? "×" : "☰"}
              </span>
            </button>
          </div>

          {isMobileMenuOpen && (
            <div className="absolute left-0 right-0 top-[calc(100%+10px)] rounded-[22px] border border-[#31506D] bg-[#173B5E] p-4 text-white shadow-[0_18px_40px_rgba(16,40,68,0.28)]">
              <p className="mb-3 px-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C0D0E0]">
                Workspace
              </p>

              <nav className="flex flex-col gap-2">
                {navigation.map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => navigateToSection(item.name)}
                    className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition ${
                      activeSection === item.name
                        ? "bg-white text-[#173B5E] shadow-sm"
                        : "text-[#E0E9F3] hover:bg-[#245783] hover:text-white"
                    }`}
                  >
                    <span className="w-6 text-center text-lg">
                      {item.icon}
                    </span>
                    {item.name}
                    {activeSection === item.name && (
                      <span className="ml-auto text-[#C9A96E]">●</span>
                    )}
                  </button>
                ))}
              </nav>

              <div className="mt-4 rounded-xl border border-[#54718A] bg-[#20496D] p-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C0D0E0]">
                  Current business
                </p>
                <p className="mt-2 font-semibold text-white">
                  {business.name}
                </p>
                <p className="mt-1 text-xs text-[#D0DCE8]">
                  {business.location || "No location set"}
                </p>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="mt-4 w-full rounded-xl border border-[#55718D] px-4 py-3 text-left text-sm font-medium text-white transition hover:border-[#C9A96E] hover:bg-[#245783] disabled:opacity-50"
              >
                {loggingOut ? "Logging out..." : "↪ Log out"}
              </button>

              <p className="mt-4 text-center text-[10px] tracking-wide text-[#B4C4D8]">
                Powered by focuusai
              </p>
            </div>
          )}
        </div>

        {/* DESKTOP FLOATING SIDEBAR */}
        <aside className="relative z-20 hidden w-full shrink-0 rounded-[26px] border border-[#31506D] bg-[#173B5E] p-5 text-white shadow-[0_18px_50px_rgba(12,35,65,0.24)] md:sticky md:top-6 md:flex md:h-[calc(100vh-48px)] md:w-[260px] md:flex-col md:overflow-y-auto">
          <div className="mb-10">
            <h1 className="text-[29px] font-semibold leading-none tracking-[-1.8px] text-white">
              focuusai<span className="font-medium text-[#C9A96E]">.</span>
            </h1>

            <p className="mt-2 text-[9px] font-semibold tracking-[0.24em] text-[#C0D0E0]">
              BUSINESS PLATFORM
            </p>

            <div className="mt-5 h-px w-10 bg-[#C9A96E]/90" />
          </div>

          <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C0D0E0]">
            Workspace
          </p>

          <nav className="flex flex-col gap-2">
            {navigation.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() => navigateToSection(item.name)}
                className={`flex items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition ${
                  activeSection === item.name
                    ? "bg-white text-[#173B5E] shadow-[0_5px_18px_rgba(0,0,0,0.16)]"
                    : "text-[#E0E9F3] hover:bg-[#245783] hover:text-white"
                }`}
              >
                <span className="text-lg">{item.icon}</span>
                {item.name}
              </button>
            ))}
          </nav>

          <div className="mt-8 hidden rounded-2xl border border-[#54718A] bg-[#20496D] p-4 md:block">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C0D0E0]">
              Current business
            </p>

            <p className="mt-2 font-semibold text-white">{business.name}</p>

            <p className="mt-1 text-xs text-[#D0DCE8]">
              {business.location || "No location set"}
            </p>
          </div>

          <div className="mt-auto pt-8">
            <button
              onClick={handleLogout}
              disabled={loggingOut}
              className="w-full rounded-xl border border-[#54718A] px-4 py-3 text-left text-sm font-medium text-[#E0E9F3] transition hover:border-[#C9A96E]/60 hover:bg-[#245783] disabled:opacity-50"
            >
              {loggingOut ? "Logging out..." : "↪ Log out"}
            </button>

            <p className="mt-4 text-center text-[10px] tracking-wide text-[#B4C4D8]">
              Powered by focuusai
            </p>
          </div>
        </aside>

        {/* FLOATING MAIN WORKSPACE */}
        <main className="relative z-10 min-h-[70vh] min-w-0 flex-1 rounded-[26px] border border-white bg-white p-5 shadow-[0_16px_45px_rgba(16,40,68,0.14)] sm:p-7 md:min-h-[calc(100vh-48px)] md:p-8 lg:p-10">
          <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium tracking-wide text-[#6D7C8D]">
                Workspace / {activeSection}
              </p>

              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[#173B5E]">
                {activeSection}
              </h2>
            </div>

            <div className="rounded-full border border-[#E6E8EB] bg-white px-4 py-2 text-sm text-[#6D7C8D] shadow-[0_3px_12px_rgba(16,40,68,0.04)]">
              <span className="mr-2 inline-block h-2 w-2 rounded-full bg-emerald-500" />
              Connected to Supabase
            </div>
          </header>

          {errorMessage && (
            <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {errorMessage}
            </div>
          )}

          {successMessage && (
            <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
              {successMessage}
            </div>
          )}

          {/* DASHBOARD */}
          {activeSection === "Dashboard" && (
            <div className="space-y-6">
              {isStaff ? (
                <div className={`${cardClass} p-7`}>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6D7C8D]">
                    Staff workspace
                  </p>

                  <h3 className="mt-3 text-2xl font-semibold text-[#173B5E]">
                    Welcome, {business.name} staff!
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-[#6D7C8D]">
                    Use the scanner to manage customer loyalty stamps.
                  </p>

                  <button
                    onClick={() => router.push("/scan")}
                    className={`${primaryButton} mt-6`}
                  >
                    Open Stamp Scanner →
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <p className="text-sm font-medium text-[#6D7C8D]">
                      Business overview
                    </p>

                    <h3 className="mt-1 text-2xl font-semibold tracking-tight text-[#173B5E]">
                      Welcome back!
                    </h3>

                    <p className="mt-1 text-sm text-[#6D7C8D]">
                      Welcome to {business.name}.
                    </p>
                  </div>

                  <div className={`${cardClass} p-7`}>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6D7C8D]">
                      Your business
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-4">
                      {logoUrl ? (
                        <img
                          src={logoUrl}
                          alt={`${business.name} logo`}
                          className="h-16 w-16 rounded-2xl border border-[#E6E8EB] object-cover"
                        />
                      ) : (
                        <div
                          className="flex h-16 w-16 items-center justify-center rounded-2xl text-2xl font-semibold text-white"
                          style={{ backgroundColor: brandColor }}
                        >
                          {business.name.charAt(0).toUpperCase()}
                        </div>
                      )}

                      <div>
                        <h3 className="text-3xl font-semibold tracking-tight text-[#173B5E]">
                          {business.name}
                        </h3>
                        <p className="mt-1 text-xs text-[#6D7C8D]">
                          Your café brand colour
                          <span
                            className="ml-2 inline-block h-3 w-3 rounded-full border border-black/10 align-middle"
                            style={{ backgroundColor: brandColor }}
                          />
                        </p>
                      </div>
                    </div>

                    <p className="mt-4 text-sm text-[#6D7C8D]">
                      {business.email || "No business email"}
                    </p>

                    <p className="mt-1 text-sm text-[#6D7C8D]">
                      {business.location || "No location set"}
                    </p>

                    <button
                      onClick={() => navigateToSection("Settings")}
                      className={`${secondaryButton} mt-6`}
                    >
                      Edit business details →
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {["Customers", "Loyalty Programs"].map((item) => (
                      <button
                        key={item}
                        onClick={() => navigateToSection(item as Section)}
                        className={`${cardClass} group text-left transition duration-200 hover:-translate-y-1 hover:border-[#C9A96E]/60 hover:shadow-[0_12px_30px_rgba(16,40,68,0.08)]`}
                      >
                        <p className="font-semibold text-[#173B5E]">{item}</p>

                        <p className="mt-2 text-sm leading-6 text-[#6D7C8D]">
                          {item === "Customers"
                            ? `${customers.length} registered customers.`
                            : `${programs.length} loyalty programs created.`}
                        </p>

                        <p className="mt-5 text-sm font-semibold text-[#173B5E]">
                          Open section <span className="text-[#C9A96E]">→</span>
                        </p>
                      </button>
                    ))}

                    {isOwner && (
                      <button
                        onClick={() => navigateToSection("Staff")}
                        className={`${cardClass} group text-left transition duration-200 hover:-translate-y-1 hover:border-[#C9A96E]/60 hover:shadow-[0_12px_30px_rgba(16,40,68,0.08)]`}
                      >
                        <p className="font-semibold text-[#173B5E]">Staff</p>

                        <p className="mt-2 text-sm leading-6 text-[#6D7C8D]">
                          {staff.length} business members.
                        </p>

                        <p className="mt-5 text-sm font-semibold text-[#173B5E]">
                          Manage staff <span className="text-[#C9A96E]">→</span>
                        </p>
                      </button>
                    )}
                  </div>

                  <BusinessQRCode businessId={business.id} />

                  <div className={cardClass}>
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h3 className="font-semibold text-[#173B5E]">
                          Customer experience
                        </h3>

                        <p className="mt-1 text-sm text-[#6D7C8D]">
                          See how your loyalty rewards appear to customers.
                        </p>
                      </div>

                      <button
                        onClick={() => navigateToSection("Preview Rewards")}
                        className={primaryButton}
                      >
                        Preview Customer Rewards →
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* LOYALTY PROGRAMS */}
          {canManageBusiness && activeSection === "Loyalty Programs" && (
            <div className="space-y-7">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C9A96E]">
                    Customer retention
                  </p>

                  <h3 className="mt-2 text-2xl font-semibold tracking-tight text-[#173B5E]">
                    Loyalty management
                  </h3>

                  <p className="mt-2 max-w-xl text-sm leading-6 text-[#6D7C8D]">
                    Create and manage reward programmes that encourage
                    customers to return to your business.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={loadPrograms}
                  className={secondaryButton}
                >
                  ↻ Refresh programmes
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-[#E6E8EB] bg-[#F5F4F0] p-5">
                  <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#6D7C8D]">
                    Total programmes
                  </p>
                  <p className="mt-3 text-3xl font-semibold tracking-tight text-[#173B5E]">
                    {programs.length}
                  </p>
                  <p className="mt-1 text-xs text-[#6D7C8D]">
                    Created for your business
                  </p>
                </div>

                <div className="rounded-2xl border border-[#DCEBE2] bg-[#F2F8F4] p-5">
                  <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#527C61]">
                    Active programmes
                  </p>
                  <p className="mt-3 text-3xl font-semibold tracking-tight text-[#285C3D]">
                    {activeProgramCount}
                  </p>
                  <p className="mt-1 text-xs text-[#527C61]">
                    Currently enabled
                  </p>
                </div>

                <div className="rounded-2xl border border-[#E6E8EB] bg-white p-5">
                  <p className="text-xs font-medium uppercase tracking-[0.12em] text-[#6D7C8D]">
                    Inactive programmes
                  </p>
                  <p className="mt-3 text-3xl font-semibold tracking-tight text-[#173B5E]">
                    {inactiveProgramCount}
                  </p>
                  <p className="mt-1 text-xs text-[#6D7C8D]">
                    Currently paused
                  </p>
                </div>
              </div>

              <div className={`${cardClass} p-6 sm:p-7`}>
                <div className="mb-6 flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EAF1F8] text-xl text-[#173B5E]">
                    +
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-[#173B5E]">
                      Create a loyalty programme
                    </h3>
                    <p className="mt-1 text-sm leading-6 text-[#6D7C8D]">
                      Define the stamps customers need and the reward they
                      receive when they complete the card.
                    </p>
                  </div>
                </div>

                <form onSubmit={addProgram} className="space-y-5">
                  <div className="grid gap-5 md:grid-cols-2">
                    <div>
                      <label className="mb-2 block text-sm font-medium text-[#1D2D40]">
                        Programme name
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
                      <label className="mb-2 block text-sm font-medium text-[#1D2D40]">
                        Required stamps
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

                    <div className="md:col-span-2">
                      <label className="mb-2 block text-sm font-medium text-[#1D2D40]">
                        Customer reward
                      </label>
                      <input
                        required
                        value={rewardName}
                        onChange={(e) => setRewardName(e.target.value)}
                        placeholder="e.g. 1 Free Coffee"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#E6E8EB] bg-[#F5F4F0] p-5">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#6D7C8D]">
                        Card appearance preview
                      </p>
                      <span className="rounded-full border border-[#D8C7A7] bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#9A7945]">
                        Preview
                      </span>
                    </div>

                    <div
                      className="max-w-md overflow-hidden rounded-2xl p-5 text-white shadow-[0_12px_30px_rgba(23,59,94,0.18)] sm:p-6"
                      style={{ backgroundColor: brandColor }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/75">
                            {business.name}
                          </p>
                          <h4 className="mt-3 text-xl font-semibold tracking-tight">
                            {programName.trim() || "Your loyalty programme"}
                          </h4>
                        </div>
                        {logoUrl ? (
                          <img
                            src={logoUrl}
                            alt=""
                            className="h-10 w-10 rounded-lg object-cover"
                          />
                        ) : (
                          <span className="text-2xl text-white/80">✦</span>
                        )}
                      </div>

                      <div className="mt-6 grid grid-cols-5 gap-2">
                        {Array.from({
                          length: Math.min(
                            10,
                            Math.max(1, Number(stampsRequired) || 10)
                          ),
                        }).map((_, index) => (
                          <div
                            key={index}
                            className="flex aspect-square items-center justify-center rounded-full border border-white/50 bg-white/10 text-xs text-white"
                          >
                            {index + 1}
                          </div>
                        ))}
                      </div>

                      <div className="mt-6 border-t border-white/20 pt-4">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/70">
                          Complete your card and receive
                        </p>
                        <p className="mt-2 text-base font-semibold text-white">
                          {rewardName.trim() || "Your reward"}
                        </p>
                        <p className="mt-2 text-xs text-white/70">
                          {Number(stampsRequired) || 10} stamps required
                        </p>
                      </div>
                    </div>

                    <p className="mt-3 text-xs leading-5 text-[#6D7C8D]">
                      This is a visual preview of the programme setup, not a
                      live customer card or record of collected stamps.
                    </p>
                  </div>

                  <div className="flex flex-col gap-3 border-t border-[#E6E8EB] pt-5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-[#6D7C8D]">
                      New programmes are created as active by default.
                    </p>
                    <button
                      type="submit"
                      disabled={addingProgram}
                      className={`${primaryButton} w-full sm:w-auto`}
                    >
                      {addingProgram
                        ? "Creating programme..."
                        : "+ Create loyalty programme"}
                    </button>
                  </div>
                </form>
              </div>

              <div className="space-y-5">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C9A96E]">
                      Your business
                    </p>
                    <h3 className="mt-2 text-xl font-semibold text-[#173B5E]">
                      Your loyalty programmes
                    </h3>
                    <p className="mt-1 text-sm text-[#6D7C8D]">
                      Manage the rewards available to your customers.
                    </p>
                  </div>
                  <span className="rounded-full border border-[#E6E8EB] bg-[#F5F4F0] px-3 py-2 text-xs font-medium text-[#6D7C8D]">
                    {programs.length} total
                  </span>
                </div>

                {programs.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[#D5DCE4] bg-[#F9FAFB] px-5 py-12 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF1F8] text-2xl text-[#173B5E]">
                      ◇
                    </div>
                    <h4 className="mt-4 font-semibold text-[#173B5E]">
                      No loyalty programmes yet
                    </h4>
                    <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#6D7C8D]">
                      Your programmes will appear here after you create your
                      first reward system.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-5 xl:grid-cols-2">
                    {programs.map((program) => (
                      <div
                        key={program.id}
                        className="group overflow-hidden rounded-2xl border border-[#E6E8EB] bg-white shadow-[0_4px_20px_rgba(16,40,68,0.045)] transition duration-200 hover:-translate-y-0.5 hover:border-[#C9A96E]/60 hover:shadow-[0_12px_30px_rgba(16,40,68,0.09)]"
                      >
                        <div className="p-5 sm:p-6">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#C9A96E]">
                                Loyalty programme
                              </p>
                              <h4 className="mt-2 break-words text-lg font-semibold text-[#173B5E]">
                                {program.name}
                              </h4>
                              <p className="mt-1 break-words text-sm text-[#6D7C8D]">
                                {program.reward_name}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
                                program.active
                                  ? "border border-[#DCEBE2] bg-[#F2F8F4] text-[#285C3D]"
                                  : "border border-[#E6E8EB] bg-[#F5F4F0] text-[#6D7C8D]"
                              }`}
                            >
                              {program.active ? "● Active" : "○ Inactive"}
                            </span>
                          </div>

                          <div
                            className="relative mt-6 overflow-hidden rounded-2xl p-5 text-white"
                            style={{ backgroundColor: brandColor }}
                          >
                            <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full border border-white/20" />
                            <div className="pointer-events-none absolute -right-4 -top-6 h-24 w-24 rounded-full border border-white/20" />

                            <div className="relative flex items-start justify-between gap-3">
                              <div>
                                <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-white/75">
                                  {business.name}
                                </p>
                                <p className="mt-2 text-lg font-semibold">
                                  {program.name}
                                </p>
                              </div>
                              {logoUrl ? (
                                <img
                                  src={logoUrl}
                                  alt=""
                                  className="h-9 w-9 rounded-lg object-cover"
                                />
                              ) : (
                                <span className="text-xl text-white/80">✦</span>
                              )}
                            </div>

                            <div className="relative mt-5 flex flex-wrap gap-2">
                              {Array.from({
                                length: Math.min(program.stamps_required, 10),
                              }).map((_, index) => (
                                <div
                                  key={index}
                                  className="flex h-7 w-7 items-center justify-center rounded-full border border-white/50 bg-white/10 text-[10px] text-white"
                                >
                                  {index + 1}
                                </div>
                              ))}
                              {program.stamps_required > 10 && (
                                <div className="flex h-7 items-center justify-center rounded-full border border-white/50 px-2 text-[10px] text-white">
                                  +{program.stamps_required - 10}
                                </div>
                              )}
                            </div>

                            <div className="relative mt-5 border-t border-white/20 pt-4">
                              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-white/70">
                                Complete the card to unlock
                              </p>
                              <p className="mt-1 font-semibold text-white">
                                {program.reward_name}
                              </p>
                            </div>
                          </div>

                          <div className="mt-5 grid grid-cols-2 gap-3">
                            <div className="rounded-xl bg-[#F5F4F0] p-4">
                              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6D7C8D]">
                                Required stamps
                              </p>
                              <p className="mt-2 text-2xl font-semibold text-[#173B5E]">
                                {program.stamps_required}
                              </p>
                            </div>
                            <div className="rounded-xl bg-[#F5F4F0] p-4">
                              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6D7C8D]">
                                Programme status
                              </p>
                              <p
                                className={`mt-2 text-sm font-semibold ${
                                  program.active
                                    ? "text-[#285C3D]"
                                    : "text-[#6D7C8D]"
                                }`}
                              >
                                {program.active ? "Running" : "Paused"}
                              </p>
                            </div>
                          </div>

                          <div className="mt-5 flex flex-wrap gap-2 border-t border-[#E6E8EB] pt-5">
                            <button
                              type="button"
                              disabled={
                                updatingProgramId === program.id ||
                                deletingProgramId === program.id
                              }
                              onClick={() => toggleProgram(program)}
                              className={`${secondaryButton} flex-1 disabled:opacity-50`}
                            >
                              {updatingProgramId === program.id
                                ? "Updating..."
                                : program.active
                                  ? "Pause programme"
                                  : "Activate programme"}
                            </button>
                            <button
                              type="button"
                              disabled={
                                deletingProgramId === program.id ||
                                updatingProgramId === program.id
                              }
                              onClick={() => deleteProgram(program)}
                              className="rounded-xl border border-red-200 px-4 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                            >
                              {deletingProgramId === program.id
                                ? "Deleting..."
                                : "Delete"}
                            </button>
                          </div>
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
                  <h3 className="text-lg font-semibold text-[#173B5E]">
                    Add Customer
                  </h3>
                  <p className="mt-1 text-sm text-[#6D7C8D]">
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
                    <h3 className="text-lg font-semibold text-[#173B5E]">
                      Customer List
                    </h3>
                    <p className="mt-1 text-sm text-[#6D7C8D]">
                      {customers.length} registered customers
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={loadCustomers}
                    className={secondaryButton}
                  >
                    ↻ Refresh
                  </button>
                </div>

                {customers.length === 0 ? (
                  <div className="rounded-xl bg-[#F5F4F0] p-8 text-center">
                    <p className="font-medium text-[#1D2D40]">
                      No customers yet
                    </p>
                    <p className="mt-2 text-sm text-[#6D7C8D]">
                      Add your first customer using the form above.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-[#E6E8EB] text-[#6D7C8D]">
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
                            className="border-b border-[#F5F4F0] last:border-0"
                          >
                            <td className="px-3 py-4 font-medium text-[#1D2D40]">
                              {customer.full_name}
                            </td>
                            <td className="px-3 py-4 text-[#6D7C8D]">
                              {customer.email || "—"}
                            </td>
                            <td className="px-3 py-4 text-[#6D7C8D]">
                              {customer.phone || "—"}
                            </td>
                            <td className="px-3 py-4 text-[#6D7C8D]">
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

          {/* STAFF - OWNER ONLY */}
          {isOwner && activeSection === "Staff" && (
            <div className="space-y-6">
              <div className={cardClass}>
                <div className="mb-5">
                  <h3 className="text-lg font-semibold text-[#173B5E]">
                    Invite Staff Member
                  </h3>
                  <p className="mt-1 text-sm text-[#6D7C8D]">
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
                    <h3 className="text-lg font-semibold text-[#173B5E]">
                      Your Staff
                    </h3>
                    <p className="mt-1 text-sm text-[#6D7C8D]">
                      {staff.length} business members
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={loadStaff}
                    className={secondaryButton}
                  >
                    ↻ Refresh
                  </button>
                </div>

                {staff.length === 0 ? (
                  <div className="rounded-xl bg-[#F5F4F0] p-8 text-center">
                    <p className="font-medium text-[#1D2D40]">
                      No staff members yet
                    </p>
                    <p className="mt-2 text-sm text-[#6D7C8D]">
                      Invite your first employee using the form above.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-[#E6E8EB] text-[#6D7C8D]">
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
                            className="border-b border-[#F5F4F0] last:border-0"
                          >
                            <td className="px-3 py-4 font-medium text-[#1D2D40]">
                              {member.full_name || "Unnamed"}
                            </td>
                            <td className="px-3 py-4 text-[#6D7C8D]">
                              {member.email || "—"}
                            </td>
                            <td className="px-3 py-4">
                              <span className="rounded-full bg-[#EAF1F8] px-3 py-1 text-xs font-medium text-[#173B5E]">
                                {member.role}
                              </span>
                            </td>
                            <td className="px-3 py-4 text-[#6D7C8D]">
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

          {activeSection === "Preview Rewards" && (
  <InteractiveRewardsPreview
    businessName={business.name}
    businessLocation={business.location}
    programs={programs}
    brandColor={business.brand_color}
    logoUrl={business.logo_url}
    onBack={() => navigateToSection("Dashboard")}
    onManage={() => navigateToSection("Loyalty Programs")}
  />
)}

          {/* SETTINGS */}
          {canManageBusiness && activeSection === "Settings" && (
            <div className="max-w-3xl space-y-6">
              {/* BUSINESS INFORMATION */}
              <div className={cardClass}>
                <h3 className="text-lg font-semibold text-[#173B5E]">
                  Business Information
                </h3>

                <p className="mb-6 mt-1 text-sm text-[#6D7C8D]">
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

              {/* CAFÉ BRANDING - OWNER ONLY */}
              {isOwner && (
                <div className={`${cardClass} space-y-7`}>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#C9A96E]">
                      Personalisation
                    </p>
                    <h3 className="mt-2 text-xl font-semibold text-[#173B5E]">
                      Café Branding
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-[#6D7C8D]">
                      Give your digital loyalty experience your café's own
                      identity. Your logo and brand colour will be used on
                      customer-facing pages once those pages are connected to
                      these settings.
                    </p>
                  </div>

                  {/* LOGO UPLOAD */}
                  <div className="rounded-2xl border border-[#E6E8EB] bg-[#FAFAF9] p-5">
                    <h4 className="font-semibold text-[#173B5E]">
                      Café logo
                    </h4>
                    <p className="mt-1 text-sm text-[#6D7C8D]">
                      Upload a square PNG, JPG or WebP logo. Maximum size: 5 MB.
                    </p>

                    <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
                      <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#E6E8EB] bg-white">
                        {logoFile ? (
                          <img
                            src={URL.createObjectURL(logoFile)}
                            alt="Selected café logo preview"
                            className="h-full w-full object-contain"
                          />
                        ) : logoUrl ? (
                          <img
                            src={logoUrl}
                            alt={`${business.name} logo`}
                            className="h-full w-full object-contain"
                          />
                        ) : (
                          <div
                            className="flex h-full w-full items-center justify-center text-3xl font-semibold text-white"
                            style={{ backgroundColor: brandColor }}
                          >
                            {business.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <label
                          htmlFor="cafe-logo-upload"
                          className="mb-2 block text-sm font-medium text-[#1D2D40]"
                        >
                          Choose an image
                        </label>
                        <input
                          id="cafe-logo-upload"
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={(e) => {
                            const selectedFile = e.target.files?.[0] ?? null;
                            setLogoFile(selectedFile);
                            setErrorMessage("");
                            setSuccessMessage("");
                          }}
                          className="block w-full text-sm text-[#6D7C8D] file:mr-3 file:rounded-lg file:border-0 file:bg-[#EAF1F8] file:px-4 file:py-2 file:text-sm file:font-medium file:text-[#173B5E] hover:file:bg-[#DCE8F3]"
                        />
                        <p className="mt-2 text-xs text-[#6D7C8D]">
                          {logoFile
                            ? `Selected: ${logoFile.name}`
                            : "Your current logo will remain until you upload a new one."}
                        </p>

                        <button
                          type="button"
                          onClick={uploadLogo}
                          disabled={!logoFile || uploadingLogo}
                          className={`${primaryButton} mt-4`}
                        >
                          {uploadingLogo ? "Uploading logo..." : "Upload logo"}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* BRAND COLOUR */}
                  <div className="rounded-2xl border border-[#E6E8EB] bg-[#FAFAF9] p-5">
                    <h4 className="font-semibold text-[#173B5E]">
                      Brand colour
                    </h4>
                    <p className="mt-1 text-sm text-[#6D7C8D]">
                      Choose the main colour customers will see on your café's
                      digital loyalty experience.
                    </p>

                    <div className="mt-5 flex flex-wrap items-center gap-4">
                      <input
                        type="color"
                        value={brandColor}
                        onChange={(e) => setBrandColor(e.target.value)}
                        aria-label="Choose café brand colour"
                        className="h-14 w-20 cursor-pointer rounded-xl border border-[#E6E8EB] bg-white p-1"
                      />

                      <div>
                        <p className="text-sm font-medium text-[#1D2D40]">
                          Selected colour
                        </p>
                        <p className="mt-1 font-mono text-sm text-[#6D7C8D]">
                          {brandColor.toUpperCase()}
                        </p>
                      </div>
                    </div>

                    <div
                      className="mt-5 overflow-hidden rounded-2xl p-5 text-white"
                      style={{ backgroundColor: brandColor }}
                    >
                      <div className="flex items-center gap-3">
                        {logoUrl ? (
                          <img
                            src={logoUrl}
                            alt=""
                            className="h-12 w-12 rounded-xl bg-white object-contain p-1"
                          />
                        ) : (
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-xl font-semibold">
                            {business.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="text-xs font-medium text-white/75">
                            BRAND PREVIEW
                          </p>
                          <p className="mt-1 text-lg font-semibold">
                            {business.name}
                          </p>
                        </div>
                      </div>
                      <div className="mt-5 inline-flex rounded-xl bg-white px-4 py-2 text-sm font-semibold" style={{ color: brandColor }}>
                        Customer rewards
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={saveBranding}
                      disabled={savingBranding}
                      className={`${primaryButton} mt-5`}
                    >
                      {savingBranding ? "Saving colour..." : "Save brand colour"}
                    </button>
                  </div>

                  <p className="text-xs leading-5 text-[#6D7C8D]">
                    Logo uploads and colour changes are saved separately.
                    Upload your logo first, then save your brand colour.
                  </p>
                </div>
              )}

              <div className={cardClass}>
                <h3 className="font-semibold text-[#173B5E]">Business ID</h3>
                <p className="mt-2 break-all text-sm text-[#6D7C8D]">
                  {business.id}
                </p>
              </div>
            </div>
          )}

          <footer className="mt-12 border-t border-[#E6E8EB] pt-5 text-xs tracking-wide text-[#6D7C8D]">
            focuusai <span className="text-[#C9A96E]">·</span> Business Platform
          </footer>
        </main>
      </div>
    </div>
  );
}
