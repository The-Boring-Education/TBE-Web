import { OneTimePricingPage } from "@tbe/components";
import { routes } from "@tbe/constants";
import { Zap } from "lucide-react";

import {
  DSA_PRICING_FAQ_ITEMS,
  DSA_PRICING_STATS,
  DSA_PRICING_TRUST_SIGNALS,
  DSA_YATRA_ACCESS_PLAN_KEY,
  DSA_YATRA_PRODUCT_TYPE,
} from "../lib/dsaPricingPageConstants";

const DsaYatraPricingPage = () => (
  <OneTimePricingPage
    productType={DSA_YATRA_PRODUCT_TYPE}
    productName="DSA Yatra"
    accessPlanKey={DSA_YATRA_ACCESS_PLAN_KEY}
    dashboardHref={routes.dsayatra.dashboard}
    seo={{
      title: "Pricing — DSA Yatra | The Boring Education",
      description:
        "Master DSA with structured practice. One-time payment, lifetime access to 400+ problems, topic-wise sheets, and revision tracking.",
    }}
    hero={{
      badge: "DSA YATRA PRICING",
      title: (
        <>
          Invest in Your <span className="text-[#ff4d4d]">DSA Mastery.</span>
        </>
      ),
      subtitle:
        "One-time payment. Lifetime access. Structured practice with topic-wise sheets, company patterns, and smart revision tools.",
    }}
    stats={DSA_PRICING_STATS}
    highlight={{
      icon: Zap,
      title: "Free Tier Included",
      body: (
        <>
          Every user gets access to{" "}
          <strong className="text-white">3 Easy</strong>,{" "}
          <strong className="text-white">2 Medium</strong>,{" "}
          <strong className="text-white">1 Hard</strong>, and{" "}
          <strong className="text-white">1 Real-World</strong> problem per topic
          — completely free. Pay once to unlock everything, for life.
        </>
      ),
    }}
    faqItems={DSA_PRICING_FAQ_ITEMS}
    trustSignals={DSA_PRICING_TRUST_SIGNALS}
  />
);

export default DsaYatraPricingPage;
