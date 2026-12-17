import { buildCheckoutUrl, getProductConfig, routes } from "@tbe/constants";
import { usePaymentStatus, useUser } from "@tbe/hooks";
import { CACHE_TIMES, queryKeys, useQuery } from "@tbe/query";
import {
  buildSubscriptionPlansRequestUrl,
  getPlatformCheckoutOrigin,
  normalizeSubscriptionPlansForPricing,
  sendRequest,
} from "@tbe/utils";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  type LucideIcon,
  Star,
} from "lucide-react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import type { ReactNode } from "react";

import LoadingSpinner from "../LoadingSpinner";
import {
  PricingFaqAccordion,
  type PricingFaqItem,
} from "./PricingFaqAccordion";
import type { PricingAccentTheme } from "./pricingPlanThemes";
import { SubscriptionPricingPlanCard } from "./SubscriptionPricingPlanCard";

export type OneTimePricingStat = {
  icon: LucideIcon;
  value: string;
  label: string;
};

export type OneTimePricingTrustSignal = {
  icon: LucideIcon;
  text: string;
};

export type OneTimePricingPageProps = {
  productType: "DSA_YATRA" | "ONCAMPUS";
  /** Shown to owners: "You own {productName}". */
  productName: string;
  /** Plan key whose purchase unlocks the product, used for the owned check. */
  accessPlanKey: string;
  dashboardHref: string;
  seo: { title: string; description: string };
  hero: { badge: string; title: ReactNode; subtitle: string };
  stats: readonly OneTimePricingStat[];
  highlight: { icon: LucideIcon; title: string; body: ReactNode };
  faqItems: PricingFaqItem[];
  trustSignals: readonly OneTimePricingTrustSignal[];
  accentTheme?: PricingAccentTheme;
};

/**
 * Pricing page of a one-time product (DSA Yatra, On-Campus): its sellable
 * plans as centred "buy once" cards, or an owned state for learners who
 * already have access. Each app passes its own copy.
 */
export const OneTimePricingPage = ({
  productType,
  productName,
  accessPlanKey,
  dashboardHref,
  seo,
  hero,
  stats,
  highlight,
  faqItems,
  trustSignals,
  accentTheme = "dark",
}: OneTimePricingPageProps) => {
  const router = useRouter();
  const { user } = useUser();
  const productConfig = getProductConfig(productType);

  const plansQuery = useQuery({
    queryKey: queryKeys.payment.plans(productType),
    queryFn: async () => {
      const res = await sendRequest({
        method: "GET",
        url: buildSubscriptionPlansRequestUrl(productType),
      });
      if (!res.status || res.data === undefined) {
        throw new Error(
          typeof res.message === "string"
            ? res.message
            : "Failed to load pricing plans",
        );
      }
      return normalizeSubscriptionPlansForPricing(res.data);
    },
    ...CACHE_TIMES.STANDARD,
    retry: false,
  });

  const ownership = usePaymentStatus({
    userId: user?.id,
    productId: accessPlanKey,
    productType,
    isPremium: true,
  });
  const owned = Boolean(user) && ownership.isPurchased === true;
  const loading =
    plansQuery.isLoading || (Boolean(user) && ownership.isLoading);
  const plans = plansQuery.data ?? [];
  const showDetails = !loading && (owned || plans.length > 0);

  const handleBack = () => {
    const ref = typeof document !== "undefined" ? document.referrer : "";
    const fromOurSite = ref && new URL(ref).origin === window.location.origin;
    if (fromOurSite && window.history.length > 1) {
      router.back();
      return;
    }
    void router.push(dashboardHref);
  };

  const handleBuy = (planKey: string) => {
    if (!user) {
      const returnUrl = encodeURIComponent(
        `${window.location.pathname}${window.location.search}`,
      );
      window.location.href = `${routes.login}?redirect=${returnUrl}`;
      return;
    }

    const platformBase = getPlatformCheckoutOrigin();
    if (!platformBase) {
      console.error(
        "NEXT_PUBLIC_PLATFORM_URL is missing; cannot open Platform checkout.",
      );
      return;
    }
    window.location.href = `${platformBase}${buildCheckoutUrl({
      productType,
      productId: planKey,
      next: `${window.location.origin}${dashboardHref}`,
    })}`;
  };

  return (
    <>
      <Head>
        <title>{seo.title}</title>
        <meta name="description" content={seo.description} />
      </Head>

      <div className="bg-[#050505] min-h-screen text-white font-sans antialiased selection:bg-[#ff4d4d]/30 selection:text-white">
        <div className="sticky top-0 z-20 flex justify-start px-6 py-4 bg-[#050505]/80 backdrop-blur-md border-b border-white/5">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#a0a0a0] hover:text-white transition-colors cursor-pointer"
            aria-label="Go back"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden />
            Back
          </button>
        </div>

        <section className="relative overflow-hidden pt-8 pb-10">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[350px] bg-[#ff4d4d]/10 rounded-full blur-[140px] pointer-events-none" />

          <div className="relative max-w-4xl mx-auto px-4 text-center">
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="inline-flex items-center gap-2 bg-[#ff4d4d]/10 border border-[#ff4d4d]/30 text-[#ff4d4d] text-[11px] font-bold px-4 py-1.5 rounded-full mb-6 uppercase tracking-wider"
            >
              <Star className="w-3.5 h-3.5 fill-[#ff4d4d]" />
              {hero.badge}
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-3xl md:text-5xl font-extrabold text-white mb-4 tracking-tight leading-tight"
            >
              {hero.title}
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="text-[#909090] text-sm md:text-base max-w-2xl mx-auto leading-relaxed font-normal"
            >
              {hero.subtitle}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="mt-6 border-t border-b border-white/10 py-3"
            >
              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11px] sm:text-xs font-medium text-[#a0a0a0]">
                {stats.map(({ icon: Icon, value, label }) => (
                  <div key={label} className="flex items-center gap-1.5">
                    <Icon className="w-3.5 h-3.5 text-[#ff4d4d] shrink-0" />
                    <span className="font-bold text-white">{value}</span>
                    {label}
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-8">
          {loading && (
            <div className="flex justify-center py-20">
              <div className="flex flex-col items-center gap-3">
                <LoadingSpinner height={10} width={10} />
                <p className="text-[#707070] text-xs">Loading plans…</p>
              </div>
            </div>
          )}

          {!loading && owned && (
            <motion.div
              data-testid="one-time-pricing-owned"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="mx-auto max-w-md rounded-2xl border border-[#ff4d4d]/40 bg-[#0c0c0c] p-6 text-center"
            >
              <BadgeCheck className="mx-auto mb-3 h-8 w-8 text-[#ff4d4d]" />
              <p className="text-lg font-bold text-white">
                You own {productName}
              </p>
              <p className="mt-1 text-sm text-[#909090]">
                Lifetime access is already on your account.
              </p>
              <Link
                href={dashboardHref}
                className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-[#ff4d4d] px-4 py-2 text-xs font-semibold text-white hover:bg-[#ff3333]"
              >
                Go to dashboard
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </motion.div>
          )}

          {!loading && !owned && plansQuery.isError && (
            <div className="text-center py-16">
              <p className="text-[#ff4d4d] mb-4 text-sm">
                {plansQuery.error instanceof Error
                  ? plansQuery.error.message
                  : "Something went wrong"}
              </p>
              <button
                type="button"
                onClick={() => void plansQuery.refetch()}
                className="text-sm text-[#ff4d4d] underline hover:text-[#ff6666] transition-colors"
              >
                Try again
              </button>
            </div>
          )}

          {!loading && !owned && !plansQuery.isError && plans.length === 0 && (
            <div className="text-center py-16">
              <p className="text-[#808080] text-sm">
                No plans available right now. We&apos;re working on it!
              </p>
            </div>
          )}

          {!loading && !owned && plans.length > 0 && (
            <div
              data-testid="one-time-pricing-plans"
              className="flex flex-wrap justify-center gap-6"
            >
              {plans.map((plan) => (
                <SubscriptionPricingPlanCard
                  key={plan.planUuid ?? plan.planKey}
                  plan={plan}
                  onSubscribe={handleBuy}
                  accentTheme={accentTheme}
                  paidCtaLabel="Buy once"
                />
              ))}
            </div>
          )}
        </section>

        {showDetails && (
          <>
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[#909090] text-xs py-4 mb-8">
              {trustSignals.map(({ icon: Icon, text }) => (
                <span key={text} className="flex items-center gap-2">
                  <Icon className="w-4 h-4 text-[#ff4d4d]" />
                  {text}
                </span>
              ))}
            </div>

            <section className="max-w-3xl mx-auto px-4 py-6">
              <motion.div
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                className="bg-[#0c0c0c] border border-[#1f1f1f] rounded-2xl p-6 text-center shadow-lg"
              >
                <div className="inline-flex items-center gap-2 mb-3">
                  <highlight.icon className="w-4 h-4 text-[#ff4d4d]" />
                  <span className="text-xs font-bold text-[#ff4d4d] uppercase tracking-wider">
                    {highlight.title}
                  </span>
                </div>
                <p className="text-[#a0a0a0] text-sm leading-relaxed max-w-lg mx-auto">
                  {highlight.body}
                </p>
              </motion.div>
            </section>

            <section className="max-w-4xl mx-auto px-4 py-12">
              <motion.h2
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                className="text-xl font-bold text-white text-center mb-8"
              >
                Why Learners Choose{" "}
                <span className="text-[#ff4d4d]">{productName}</span>
              </motion.h2>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {productConfig.reasonsToBuy.map((reason, i) => (
                  <motion.div
                    key={reason.title}
                    initial={{ opacity: 0, y: 15 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.1 }}
                    className="bg-[#0c0c0c] border border-[#1f1f1f] rounded-xl p-4 hover:border-[#ff4d4d]/40 transition-all group"
                  >
                    <div className="w-9 h-9 bg-[#ff4d4d]/10 rounded-lg flex items-center justify-center mb-3 group-hover:bg-[#ff4d4d]/20 transition-colors">
                      <reason.icon className="w-4 h-4 text-[#ff4d4d]" />
                    </div>
                    <h3 className="font-semibold text-white text-xs mb-1">
                      {reason.title}
                    </h3>
                    <p className="text-[#707070] text-[11px] leading-relaxed">
                      {reason.description}
                    </p>
                  </motion.div>
                ))}
              </div>
            </section>

            <section className="max-w-md mx-auto px-4 py-8">
              <motion.h2
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                className="text-base font-bold text-white text-center mb-4"
              >
                Frequently Asked Questions
              </motion.h2>

              <PricingFaqAccordion items={faqItems} accentTheme={accentTheme} />
            </section>

            <div className="pb-12">
              <p className="text-center text-[#505050] text-[11px]">
                Secure payment powered by{" "}
                <span className="text-[#808080]">Cashfree</span>. All prices
                include applicable taxes.
              </p>
            </div>
          </>
        )}
      </div>
    </>
  );
};
