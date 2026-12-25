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
      title: "Pricing | DSA Yatra | The Boring Education",
      description:
        "400+ DSA problems in topic-wise sheets, with company filters and weekly revisions. Pay once and keep access for life.",
    }}
    hero={{
      badge: "DSA Yatra",
      title: (
        <>
          One payment for{" "}
          <span className="text-[#ff4d4d]">every DSA problem.</span>
        </>
      ),
      subtitle:
        "Topic-wise sheets, company filters and weekly revisions. Pay once and keep access for life.",
    }}
    stats={DSA_PRICING_STATS}
    highlight={{
      icon: Zap,
      title: "What's free",
      body: (
        <>
          Every topic has <strong className="text-white">3 easy</strong>,{" "}
          <strong className="text-white">2 medium</strong>,{" "}
          <strong className="text-white">1 hard</strong> and{" "}
          <strong className="text-white">1 real-world</strong> problem you can
          solve for free. Buying opens the rest.
        </>
      ),
    }}
    faqItems={DSA_PRICING_FAQ_ITEMS}
    trustSignals={DSA_PRICING_TRUST_SIGNALS}
  />
);

export default DsaYatraPricingPage;
