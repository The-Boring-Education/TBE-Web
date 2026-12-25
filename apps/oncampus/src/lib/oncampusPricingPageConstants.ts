import type {
  OneTimePricingStat,
  OneTimePricingTrustSignal,
  PricingFaqItem,
} from "@tbe/components";
import {
  BarChart3,
  BookOpen,
  Code2,
  Shield,
  Star,
  Tag,
  Zap,
} from "lucide-react";

export const ONCAMPUS_PRODUCT_TYPE = "ONCAMPUS" as const;

/** Plan key whose purchase unlocks On Campus. */
export const ONCAMPUS_ACCESS_PLAN_KEY = "oncampus";

export const ONCAMPUS_PRICING_STATS: readonly OneTimePricingStat[] = [
  { icon: BarChart3, value: "4+", label: "Prep Tracks" },
  { icon: BookOpen, value: "Aptitude", label: "Practice" },
  { icon: Code2, value: "DSA + Sheets", label: "Interview" },
  { icon: Tag, value: "Coupons", label: "Campus deals" },
];

const ONCAMPUS_PRICING_FAQS = [
  {
    q: "Is this a one-time payment?",
    a: "Yes. You pay once and keep On Campus for life, including content we add later. Nothing renews.",
  },
  {
    q: "What is included in On Campus?",
    a: "On Campus bundles aptitude practice, interview sheets, DSA prep, and quizzes in one place, so you can prepare through every placement season.",
  },
  {
    q: "Is payment secure?",
    a: "Yes. Payments are processed securely via Cashfree. We support UPI, cards, net banking, and wallets.",
  },
  {
    q: "Can I use campus coupons?",
    a: "When your institution shares a valid coupon, you can apply it at checkout.",
  },
  {
    q: "What happens after I pay?",
    a: "Your access unlocks as soon as payment succeeds. You can start from the dashboard right away.",
  },
  {
    q: "Can I use On Campus on mobile?",
    a: "Yes. The experience is responsive and works on desktop, tablet, and mobile browsers.",
  },
  {
    q: "Who do I contact for billing help?",
    a: "Reach out through support channels listed on The Boring Education site or your campus coordinator.",
  },
] as const;

export const ONCAMPUS_PRICING_FAQ_ITEMS: PricingFaqItem[] =
  ONCAMPUS_PRICING_FAQS.map((faq, i) => ({
    id: `oncampus-pricing-faq-${i}`,
    question: faq.q,
    answer: faq.a,
  }));

export const ONCAMPUS_PRICING_TRUST_SIGNALS: readonly OneTimePricingTrustSignal[] =
  [
    { icon: Shield, text: "Secure payment by Cashfree" },
    { icon: Star, text: "Lifetime access" },
    { icon: Zap, text: "Access opens right after payment" },
  ];
