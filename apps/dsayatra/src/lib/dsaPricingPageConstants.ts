import type {
  OneTimePricingStat,
  OneTimePricingTrustSignal,
  PricingFaqItem,
} from "@tbe/components";
import { BookOpen, Code2, Layers, Shield, Star, Zap } from "lucide-react";

export const DSA_YATRA_PRODUCT_TYPE = "DSA_YATRA" as const;

/** Plan key whose purchase unlocks DSA Yatra. */
export const DSA_YATRA_ACCESS_PLAN_KEY = "lifetime";

export const DSA_PRICING_STATS: readonly OneTimePricingStat[] = [
  { icon: Code2, value: "400+", label: "DSA problems" },
  { icon: BookOpen, value: "25+", label: "sheets" },
  { icon: Layers, value: "Company-wise", label: "filters" },
];

export const DSA_PRICING_FAQS = [
  {
    q: "Is this a one-time payment?",
    a: "Yes. You pay once and keep access for life, including problems we add later.",
  },
  {
    q: "How do I pay?",
    a: "Payments go through Cashfree. You can pay by UPI, card, net banking or wallet.",
  },
  {
    q: "What do free users get?",
    a: "3 easy, 2 medium, 1 hard and 1 real-world problem in every topic. Buying opens the full question bank and the solutions.",
  },
  {
    q: "What happens after payment?",
    a: "Access opens right away: every question, the solutions, company filters and revision tools.",
  },
  {
    q: "Does it work on my phone?",
    a: "Yes. It works on phones, tablets and laptops.",
  },
  {
    q: "Can I get a refund?",
    a: "Yes. Ask within 7 days of purchase and we refund you, no questions asked.",
  },
] as const;

export const DSA_PRICING_FAQ_ITEMS: PricingFaqItem[] = DSA_PRICING_FAQS.map(
  (faq, i) => ({
    id: `dsa-pricing-faq-${i}`,
    question: faq.q,
    answer: faq.a,
  }),
);

export const DSA_PRICING_TRUST_SIGNALS: readonly OneTimePricingTrustSignal[] = [
  { icon: Shield, text: "Secure payment by Cashfree" },
  { icon: Star, text: "Lifetime access" },
  { icon: Zap, text: "Access opens right after payment" },
];
