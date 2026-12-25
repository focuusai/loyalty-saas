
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
  const [downloadMessage, setDownloadMessage] = useState("");
  const [fallbackImage, setFallbackImage] = useState("");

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
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(registrationUrl);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = registrationUrl;
        textArea.style.position = "fixed";
        textArea.style.opacity = "0";

        document.body.appendChild(textArea);
        textArea.select();

        const successful = document.execCommand("copy");
        document.body.removeChild(textArea);

        if (!successful) {
          throw new Error("Copy failed");
        }
      }

      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("Could not copy the link. Please copy it manually.");
    }
  }

  function downloadQRCode() {
    setError("");
    setDownloadMessage("");
    setFallbackImage("");

    const canvas = qrRef.current?.querySelector("canvas");

    if (!canvas) {
      setError("QR code is not ready yet.");
      return;
    }

    try {
      const padding = 48;
      const size = canvas.width + padding * 2;

      const downloadCanvas = document.createElement("canvas");
      downloadCanvas.width = size;
      downloadCanvas.height = size;

      const context = downloadCanvas.getContext("2d");

      if (!context) {
        setError("Could not prepare the QR code image.");
        return;
      }

      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, size, size);

      context.drawImage(canvas, padding, padding);

      const imageUrl = downloadCanvas.toDataURL("image/png");
      const fileName = `${slug}-loyalty-qr.png`;

      const isAppleMobile =
        /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" &&
          navigator.maxTouchPoints > 1);

      if (isAppleMobile) {
        const newWindow = window.open(imageUrl, "_blank");

        if (newWindow) {
          setDownloadMessage(
            "Your QR image is open. Press and hold the image, then choose Save to Photos."
          );
        } else {
          setFallbackImage(imageUrl);
          setDownloadMessage(
            "Open the image below, then press and hold it to save."
          );
        }

        return;
      }

      const link = document.createElement("a");
      link.href = imageUrl;
      link.download = fileName;
      link.style.display = "none";

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setDownloadMessage("Your QR code download has started.");
    } catch {
      setError("Could not download the QR code. Please try again.");
    }
  }

  const cardClass =
    "rounded-[24px] border border-[#E6E8EB] bg-white p-5 shadow-[0_8px_30px_rgba(23,59,94,0.06)] sm:p-7";

  const secondaryButton =
    "w-full rounded-xl border border-[#E6E8EB] bg-white px-4 py-3 text-sm font-semibold text-[#173B5E] transition hover:border-[#C9A96E] hover:bg-[#F5F4F0] sm:w-auto";

  return (
    <div className={cardClass}>
      <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#C9A96E]" />
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6D7C8D]">
              Customer registration
            </p>
          </div>

          <h3 className="mt-3 text-xl font-semibold tracking-tight text-[#173B5E]">
            Business QR Code
          </h3>

          <p className="mt-2 max-w-xl text-sm leading-6 text-[#6D7C8D]">
            Give your customers a simple way to join your digital loyalty
            programme. One scan takes them directly to your registration page.
          </p>
        </div>

        <div className="rounded-full border border-[#E6E8EB] bg-[#F5F4F0] px-3 py-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#173B5E]">
            Your QR
          </span>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-3 rounded-2xl bg-[#F5F4F0] p-5">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#D9E1E9] border-t-[#173B5E]" />
          <p className="text-sm text-[#6D7C8D]">
            Loading your registration QR code...
          </p>
        </div>
      ) : error && !slug ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      ) : (
        <div className="grid gap-7 lg:grid-cols-[280px_minmax(0,1fr)]">
          <div className="flex flex-col items-center">
            <div className="w-full rounded-[22px] border border-[#E6E8EB] bg-[#F5F4F0] p-5">
              <div className="rounded-2xl bg-white p-4 shadow-[0_5px_20px_rgba(23,59,94,0.06)]">
                <div ref={qrRef} className="flex justify-center">
                  <QRCodeCanvas
                    value={registrationUrl}
                    size={220}
                    level="H"
                    includeMargin
                    bgColor="#ffffff"
                    fgColor="#173B5E"
                  />
                </div>

                <div className="mt-4 border-t border-[#E6E8EB] pt-3 text-center">
                  <p className="text-[18px] font-semibold tracking-[-1px] text-[#173B5E]">
                    focuusai<span className="text-[#C9A96E]">.</span>
                  </p>

                  <p className="mt-1 text-[8px] font-semibold uppercase tracking-[0.2em] text-[#6D7C8D]">
                    Digital Loyalty Platform
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-3 text-center text-xs text-[#6D7C8D]">
              Ready to print and display
            </p>
          </div>

          <div className="flex min-w-0 flex-col justify-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#6D7C8D]">
                Registration link
              </p>

              <h4 className="mt-2 text-lg font-semibold text-[#173B5E]">
                Share your loyalty programme
              </h4>

              <p className="mt-2 text-sm leading-6 text-[#6D7C8D]">
                Customers can scan your QR code using their phone camera or
                open the link directly.
              </p>
            </div>

            <div className="mt-5 break-all rounded-xl border border-[#E6E8EB] bg-[#F5F4F0] p-4 text-sm leading-6 text-[#245783]">
              {registrationUrl}
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={copyLink}
                className={secondaryButton}
              >
                {copied ? "✓ Link copied" : "Copy registration link"}
              </button>

              <button
                type="button"
                onClick={downloadQRCode}
                className="w-full rounded-xl bg-[#173B5E] px-5 py-3 text-sm font-semibold text-white shadow-[0_5px_15px_rgba(23,59,94,0.15)] transition hover:bg-[#245783] sm:w-auto"
              >
                ↓ Download QR Code
              </button>
            </div>

            {downloadMessage && (
              <div className="mt-4 rounded-xl border border-[#E6E8EB] bg-[#EAF1F8] p-4 text-sm leading-6 text-[#173B5E]">
                {downloadMessage}
              </div>
            )}

            {fallbackImage && (
              <a
                href={fallbackImage}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex w-full items-center justify-center rounded-xl border border-[#C9A96E] bg-white px-4 py-3 text-sm font-semibold text-[#173B5E] transition hover:bg-[#F5F4F0]"
              >
                Open QR Code Image
              </a>
            )}

            {error && (
              <p className="mt-3 text-sm text-red-600">{error}</p>
            )}

            <div className="mt-6 flex items-start gap-3 border-t border-[#E6E8EB] pt-5">
              <span className="text-lg text-[#C9A96E]">✦</span>

              <p className="text-xs leading-6 text-[#6D7C8D]">
                Print your QR code and place it on your counter, tables or
                entrance. Every scan takes customers to your business
                registration page.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
