import { ANALYTICS_EVENTS, trackEvent } from "@tbe/analytics";
import { routes } from "@tbe/constants";
import type { MyReferralsResponse } from "@tbe/types";
import { buildReferralShareIntents } from "@tbe/utils";
import {
  ArrowRight,
  Award,
  Check,
  Copy,
  Gift,
  RefreshCw,
  Share2,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useState } from "react";

import LoadingSpinner from "../common/LoadingSpinner";

export interface ReferralsHubProps {
  data?: MyReferralsResponse | null;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

const formatReferralDate = (iso?: string): string => {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const copyTextToClipboard = async (text: string): Promise<void> => {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  if (typeof document !== "undefined") {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
  }
};

export const ReferralsHub: React.FC<ReferralsHubProps> = ({
  data,
  isLoading = false,
  error = null,
  onRetry,
}) => {
  const [copiedTarget, setCopiedTarget] = useState<"code" | "link" | null>(
    null,
  );

  useEffect(() => {
    if (!copiedTarget) return;
    const timer = window.setTimeout(() => setCopiedTarget(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedTarget]);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 py-12">
        <LoadingSpinner />
        <p className="mt-3 text-sm font-medium text-slate-600">
          Loading your referral hub...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center shadow-xs space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-red-50 text-[#FF5757] flex items-center justify-center">
            <Gift className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-slate-900">
              Could not load your referrals
            </h1>
            <p className="text-sm text-slate-600">{error}</p>
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FF5757] hover:bg-[#e04343] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Try again
            </button>
          )}
        </div>
      </section>
    );
  }

  if (!data || !data.enabled) {
    return (
      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 text-center shadow-xs space-y-4">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center">
            <Gift className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-slate-900">
              Referral program is currently unavailable
            </h1>
            <p className="text-sm text-slate-600">
              Referrals are switched off right now. Continue learning on
              Platform and check back soon.
            </p>
          </div>
          <Link
            href={routes.learn}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF5757] hover:bg-[#e04343] text-white text-sm font-semibold transition-colors"
          >
            Back to Learn
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    );
  }

  const shareUrl = data.shareUrl ?? "";
  const shareIntents = shareUrl ? buildReferralShareIntents(shareUrl) : null;

  const handleCopy = async (target: "code" | "link", value: string | null) => {
    if (!value) return;
    try {
      await copyTextToClipboard(value);
      setCopiedTarget(target);
      trackEvent(ANALYTICS_EVENTS.REFERRAL_LINK_COPY, {
        target,
        source: "referrals_page",
      });
    } catch {
      // Ignore clipboard permission failures gracefully
    }
  };

  const handleShareClick = (channel: "whatsapp" | "linkedin" | "x") => {
    trackEvent(ANALYTICS_EVENTS.REFERRAL_SHARE_CLICK, {
      channel,
      source: "referrals_page",
    });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      {/* Hero / Share Box */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-7 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 text-[#FF5757] text-xs font-semibold">
              <Gift className="w-3.5 h-3.5" />
              Refer &amp; Earn Lifetime Points
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
              Invite friends to The Boring Education
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl">
              Earn 20 Lifetime Points when a friend joins with your link and
              completes their first learning lesson or question.
            </p>
          </div>
          <Link
            href={routes.learn}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#FF5757] hover:underline shrink-0"
          >
            Back to Learn
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
          {/* Code box */}
          <div className="md:col-span-5 rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 whitespace-nowrap">
                Your Referral Code
              </p>
              <p
                data-testid="referral-code-value"
                className="text-base sm:text-lg font-bold font-mono text-slate-900 tracking-wide whitespace-nowrap"
              >
                {data.referralCode ?? "—"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy("code", data.referralCode)}
              disabled={!data.referralCode}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 hover:border-slate-300 text-xs font-semibold text-slate-800 shadow-2xs transition-colors shrink-0 cursor-pointer disabled:opacity-50"
            >
              {copiedTarget === "code" ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Code
                </>
              )}
            </button>
          </div>

          {/* Share URL box */}
          <div className="md:col-span-7 rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Shareable Invite Link
              </p>
              <p
                data-testid="referral-share-url"
                className="text-xs sm:text-sm font-medium text-slate-800 truncate"
                title={shareUrl}
              >
                {shareUrl || "—"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy("link", data.shareUrl)}
              disabled={!data.shareUrl}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FF5757] hover:bg-[#e04343] text-white text-xs font-semibold shadow-2xs transition-colors shrink-0 cursor-pointer disabled:opacity-50"
            >
              {copiedTarget === "link" ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  Copy Link
                </>
              )}
            </button>
          </div>
        </div>

        {/* Social share channels */}
        {shareIntents && (
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 mr-1">
              <Share2 className="w-3.5 h-3.5" />
              Share via:
            </span>
            <a
              href={shareIntents.whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => handleShareClick("whatsapp")}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-colors"
            >
              WhatsApp
            </a>
            <a
              href={shareIntents.linkedInUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => handleShareClick("linkedin")}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-xs font-semibold transition-colors"
            >
              LinkedIn
            </a>
            <a
              href={shareIntents.xUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => handleShareClick("x")}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-200 text-xs font-semibold transition-colors"
            >
              X
            </a>
          </div>
        )}
      </section>

      {/* Summary Metrics Strip */}
      <section
        aria-label="Referral summary"
        className="grid grid-cols-1 sm:grid-cols-3 gap-3.5"
      >
        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Friends Joined</p>
            <p
              data-testid="summary-total-joined"
              className="text-2xl font-bold text-slate-900"
            >
              {data.summary.totalJoined}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">
              Successful Referrals
            </p>
            <p
              data-testid="summary-total-successful"
              className="text-2xl font-bold text-slate-900"
            >
              {data.summary.totalSuccessful}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">
              Lifetime Points Earned
            </p>
            <p
              data-testid="summary-points-earned"
              className="text-2xl font-bold text-slate-900"
            >
              {data.summary.pointsEarned}
            </p>
          </div>
        </div>
      </section>

      {/* Referral Activity List */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            Referral Activity
          </h2>
          <span className="text-xs font-medium text-slate-500">
            {data.referrals.length}{" "}
            {data.referrals.length === 1 ? "friend" : "friends"}
          </span>
        </div>

        {data.referrals.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-2">
            <div className="w-11 h-11 mx-auto rounded-xl bg-slate-50 border border-slate-200/80 text-slate-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-800">
              No referrals yet
            </p>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
              Share your link with a friend. Once they finish onboarding and
              complete their first lesson, your reward will show up here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.referrals.map((entry) => {
              const isSuccessful = entry.status === "SUCCESSFUL";
              const initial =
                entry.refereeName.trim().charAt(0).toUpperCase() || "L";
              const dateLabel = isSuccessful
                ? formatReferralDate(entry.successfulAt ?? entry.joinedAt)
                : formatReferralDate(entry.joinedAt);

              return (
                <li
                  key={entry.id}
                  className="py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {entry.refereeImage ? (
                      <img
                        src={entry.refereeImage}
                        alt={entry.refereeName}
                        className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0">
                        {initial}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {entry.refereeName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {isSuccessful ? "First lesson completed" : "Joined"}
                        {dateLabel ? ` · ${dateLabel}` : ""}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${
                      isSuccessful
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-slate-100 text-slate-700 border border-slate-200"
                    }`}
                  >
                    {isSuccessful ? "Successful" : "Joined"}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};

export default ReferralsHub;
