import { OneTimePricingPage } from "@tbe/components";
import { routes } from "@tbe/constants";
import { GraduationCap } from "lucide-react";

import {
  ONCAMPUS_ACCESS_PLAN_KEY,
  ONCAMPUS_PRICING_FAQ_ITEMS,
  ONCAMPUS_PRICING_STATS,
  ONCAMPUS_PRICING_TRUST_SIGNALS,
  ONCAMPUS_PRODUCT_TYPE,
} from "@/lib/oncampusPricingPageConstants";

const OnCampusPricingPage = () => (
  <OneTimePricingPage
    productType={ONCAMPUS_PRODUCT_TYPE}
    productName="On Campus"
    accessPlanKey={ONCAMPUS_ACCESS_PLAN_KEY}
    dashboardHref={routes.oncampus.dashboard}
    seo={{
      title: "Pricing — On Campus | The Boring Education",
      description:
        "Placement-focused aptitude, DSA, interview sheets, and quizzes. One-time payment, lifetime access.",
    }}
    hero={{
      badge: "ON CAMPUS PRICING",
      title: (
        <>
          One price for your{" "}
          <span className="text-[#ff4d4d]">placement season.</span>
        </>
      ),
      subtitle:
        "Aptitude, DSA, core CS, interview prep and practice — everything you need in one place. Pay once, keep it for life.",
    }}
    stats={ONCAMPUS_PRICING_STATS}
    highlight={{
      icon: GraduationCap,
      title: "Built for students",
      body: "Use your dashboard to move between aptitude, sheets, DSA, and quizzes — all unlocked for life with one On Campus purchase.",
    }}
    faqItems={ONCAMPUS_PRICING_FAQ_ITEMS}
    trustSignals={ONCAMPUS_PRICING_TRUST_SIGNALS}
  />
);

export default OnCampusPricingPage;
