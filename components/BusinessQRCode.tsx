"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { createClient } from "@/lib/supabase/client";

type BusinessQRCodeProps = {
  businessId: string;
};

export default function BusinessQRCode({
  businessId,
}: BusinessQRCodeProps) {
  const [supabase] = useState(() => createClient());
  const [slug, setSlug] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const qrRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadSlug() {
      setLoading(true);
      setError("");

      const { data, error } = await supabase
        .from("businesses")
        .select("slug")
        .eq("id", businessId)
        .single();

      if (error) {
        setError(error.message);
      } else if (!data?.slug) {
        setError("This business does not have a registration link yet.");
      } else {
        setSlug(data.slug);
      }

      setLoading(false);
    }

    loadSlug();
  }, [businessId, supabase]);

  const registrationUrl =
    typeof window !== "undefined" && slug
      ? `${window.location.origin}/join/${slug}`
      : "";

  async function copyLink() {
    if (!registrationUrl) return;

    try {
      await navigator.clipboard.writeText(registrationUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy the link. Please copy it manually.");
    }
  }

  function downloadQRCode() {
    const canvas = qrRef.current?.querySelector("canvas");

    if (!canvas) {
      setError("QR code is not ready yet.");
      return;
    }

    const downloadCanvas = document.createElement("canvas");
    const padding = 40;
    const size = canvas.width + padding * 2;

    downloadCanvas.width = size;
    downloadCanvas.height = size;

    const context = downloadCanvas.getContext("2d");

    if (!context) {
      setError("Could not prepare the QR code download.");
      return;
    }

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, size, size);
    context.drawImage(canvas, padding, padding);

    const link = document.createElement("a");
    link.download = `${slug}-loyalty-qr.png`;
    link.href = downloadCanvas.toDataURL("image/png");
    link.click();
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-5">
        <h3 className="text-lg font-semibold">Business QR Code</h3>

        <p className="mt-1 text-sm text-gray-500">
          Customers can scan this code to register and join your loyalty
          program.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">
          Loading your registration QR code...
        </p>
      ) : error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : (
        <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          <div
            ref={qrRef}
            className="rounded-2xl border border-gray-200 bg-white p-4"
          >
            <QRCodeCanvas
              value={registrationUrl}
              size={220}
              level="H"
              includeMargin
              bgColor="#ffffff"
              fgColor="#111827"
            />
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-900">
              Customer registration link
            </p>

            <p className="mt-2 break-all rounded-xl bg-gray-50 p-3 text-sm text-gray-600">
              {registrationUrl}
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={copyLink}
                className="rounded-xl border border-gray-200 px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                {copied ? "Copied!" : "Copy Link"}
              </button>

              <button
                type="button"
                onClick={downloadQRCode}
                className="rounded-xl bg-gray-900 px-4 py-3 text-sm font-medium text-white hover:bg-gray-700"
              >
                Download QR Code
              </button>
            </div>

            <p className="mt-4 text-xs text-gray-400">
              You can print this QR code and place it on your counter or
              tables.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}