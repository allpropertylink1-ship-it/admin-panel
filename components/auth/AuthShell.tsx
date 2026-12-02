import type { ReactNode } from "react";

const HERO_IMAGE_MOBILE =
  "https://www.allpropertylink.co.ke/hero/mobile/verified-agents.jpg";
const HERO_IMAGE_DESKTOP =
  "https://www.allpropertylink.co.ke/hero/desktop/verified-agents.jpg";
const HERO_OVERLAY =
  "linear-gradient(rgba(10, 21, 25, 0.8), rgba(10, 21, 25, 0.65))";

export const authInputClass =
  "w-full rounded-lg border border-line bg-surface px-4 py-3 text-base text-text placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40";
export const authLabelClass = "mb-1.5 block text-sm font-medium text-text";
export const authButtonClass =
  "touch-target w-full rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-accent-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50";
export const authErrorClass =
  "mb-4 rounded-lg bg-error/20 px-4 py-3 text-sm text-error";
export const authHeadingClass = "mb-2 text-lg font-semibold text-text";
export const authSubClass = "mb-6 text-sm text-muted";

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-[100dvh] justify-center bg-primary p-4">
      {/* Hero images from the main site, matching the homepage hero carousel */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-cover bg-center md:hidden"
        style={{ backgroundImage: `${HERO_OVERLAY}, url("${HERO_IMAGE_MOBILE}")` }}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 hidden bg-cover bg-center md:block"
        style={{ backgroundImage: `${HERO_OVERLAY}, url("${HERO_IMAGE_DESKTOP}")` }}
      />

      <div className="relative z-10 my-auto w-full max-w-md">
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-2xl shadow-black/30 sm:p-8">
          <div className="mb-6 flex items-center justify-center gap-2">
            <img src="/logos/logo-mark.png" alt="" className="h-9 w-auto" />
            <img
              src="/logos/worded.png"
              alt="All Property Link"
              className="h-7 w-auto"
            />
          </div>
          {children}
        </div>

        <p className="mt-6 text-center text-xs text-muted">
          Admin access only. Unauthorized access is prohibited.
        </p>
      </div>
    </div>
  );
}
