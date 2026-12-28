"use client";
import { FlexContainer, Link, Logo, Text } from "@tbe/components";
import type { FooterVariantConfig } from "@tbe/constants";
import {
  getFooterVariantConfig,
  LINKS,
  products,
  routes,
  toPlatformUrl,
} from "@tbe/constants";
import type { FooterProps } from "@tbe/interface";
import { useMemo, useState } from "react";
import { FaGithub, FaInstagram, FaLinkedin, FaYoutube } from "react-icons/fa";

const Footer = ({ variant = "default", isMini = false }: FooterProps = {}) => {
  const [openSection, setOpenSection] = useState<string | null>(null);
  const toggleSection = (key: string) => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

  const currentYear = new Date().getFullYear();

  // Get variant configuration - memoized for performance
  const VARIANT_CONFIG = useMemo(() => getFooterVariantConfig(Logo), []);
  const variantConfig = useMemo(() => {
    return VARIANT_CONFIG[variant] || VARIANT_CONFIG.default;
  }, [variant, VARIANT_CONFIG]) as FooterVariantConfig;

  const footerSections = {
    products: [
      {
        name: "Shiksha",
        href: products.shiksha?.slug,
        description: "Free Courses",
      },
      {
        name: "Interview Prep",
        href: products.interviewPrep?.slug,
        description: "Tech Interviews",
      },
      {
        name: "YouFocus",
        href: products.youfocus?.slug,
        description: "YouTube Learning",
      },

      {
        name: "Projects",
        href: products.projects?.slug,
        description: "Real Projects",
      },
      {
        name: "Webinars",
        href: products.webinar?.slug,
        description: "Free Webinars",
      },
    ],
    tools: [
      {
        name: "Prep Yatra",
        href: products.prepYatra?.slug,
        description: "Interview Prep",
        external: true,
      },
      {
        name: "Tech Yatra",
        href: products.techYatra?.slug,
        description: "Tech Roadmaps",
        external: true,
      },
      {
        name: "DSA Yatra",
        href: products.dsaYatra?.slug,
        description: "DSA Practice",
        external: true,
      },
      {
        name: "Resume Yatra",
        href: products.resumeYatra?.slug,
        description: "Resume Builder",
        external: true,
      },
      {
        name: "Resources",
        href: products.resources?.slug,
        description: "Free Resources",
        external: true,
      },
    ],
    company: [
      {
        name: "Contact",
        href: toPlatformUrl(routes.contactUs),
        description: "Get in Touch",
      },
      {
        name: "Terms & Conditions",
        href: toPlatformUrl(routes.termsAndConditions),
        description: "Legal Terms",
      },
      {
        name: "Refund Policy",
        href: toPlatformUrl(routes.refund),
        description: "Refund Info",
      },
      {
        name: "Contribute to TBE",
        href: toPlatformUrl(routes.contribute),
        description: "Learn and Contribute",
      },
      {
        name: "Hall of Fame",
        href: toPlatformUrl(routes.hallOfFame),
        description: "Success Stories",
      },
    ],
  };

  const sections = [
    { key: "products", title: "Products", items: footerSections.products },
    { key: "tools", title: "Tools", items: footerSections.tools },
    { key: "company", title: "Company", items: footerSections.company },
  ];

  const socialLinks = [
    { icon: FaYoutube, href: LINKS.youtube, label: "YouTube" },
    { icon: FaInstagram, href: LINKS.instagram, label: "Instagram" },
    { icon: FaLinkedin, href: LINKS.officialLinkedIn, label: "LinkedIn" },
    {
      icon: FaGithub,
      href: "https://github.com/The-Boring-Education",
      label: "GitHub",
    },
  ];

  return (
    <footer className="bg-[#f8f9f9] dark:bg-dark w-full border-t border-gray-200 dark:border-gray-800">
      <div
        className={`max-w-7xl mx-auto px-4 ${isMini ? "py-6" : "py-12 pb-4"}`}
      >
        {/* Main Footer Content */}
        {!isMini && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2 mb-4">
            {/* Brand Section */}
            <div className="lg:col-span-2">
              <div className="flex md:inline-flex items-center mb-4 rounded-xl border border-gray-200 bg-white px-3 py-2 dark:border-white/[0.12] dark:bg-white/[0.05] dark:backdrop-blur-md">
                {variantConfig.branding}
              </div>
              <Text
                className="text-gray-700 dark:text-gray-400 mb-4 max-w-md hidden md:block"
                level="p"
              >
                {variantConfig.subtitle}
              </Text>
              <FlexContainer
                className="justify-center md:justify-start gap-3 md:gap-2"
                justifyCenter={false}
              >
                {socialLinks.map(({ icon: Icon, href, label }) => (
                  <Link
                    key={label}
                    href={href}
                    target="_blank"
                    className="rounded-xl border border-gray-300 bg-gray-100/90 p-2.5 transition-colors duration-200 hover:border-gray-400 hover:bg-gray-200 shadow-[inset_0_0_12px_rgba(255,255,255,0.06),inset_0_0_0_1px_rgba(255,255,255,0.04)] dark:border-white/[0.14] dark:bg-white/[0.08] dark:text-white dark:shadow-[inset_0_0_12px_rgba(255,255,255,0.06),inset_0_0_0_1px_rgba(255,255,255,0.04)] dark:backdrop-blur-md dark:hover:border-white/[0.24] dark:hover:bg-white/[0.12]"
                    aria-label={label}
                  >
                    <Icon
                      className="text-gray-700 hover:text-black dark:text-white"
                      size="1.5em"
                    />
                  </Link>
                ))}
              </FlexContainer>
            </div>

            {sections.map(({ key, title, items }) => {
              const isOpen = openSection === key;
              return (
                <div
                  key={key}
                  className="border border-gray-200 dark:border-[#2d2a31] bg-white dark:bg-[#16151a] rounded-xl p-2 md:p-3"
                >
                  {/* Mobile accordion trigger (hidden on md and up) */}
                  <button
                    type="button"
                    onClick={() => toggleSection(key)}
                    aria-expanded={isOpen}
                    aria-controls={`footer-section-${key}`}
                    className="flex w-full items-center justify-between text-left md:hidden"
                  >
                    <Text
                      className="text-black dark:text-white font-semibold"
                      level="h2"
                    >
                      {title}
                    </Text>
                    <svg
                      className={`h-3 w-3 text-gray-400 transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                      viewBox="0 0 20 20"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M5 7.5L10 12.5L15 7.5"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>

                  {/* Tablet/Desktop static heading (hidden on mobile) */}
                  <Text
                    className="hidden md:block text-black dark:text-white font-semibold mb-3"
                    level="h2"
                  >
                    {title}
                  </Text>

                  {/* Smooth collapsible body on mobile, always open on md+ */}
                  <div
                    id={`footer-section-${key}`}
                    className={`grid transition-[grid-template-rows] duration-200 ease-out md:grid-rows-[1fr] ${
                      isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div
                      className={`overflow-hidden ${
                        isOpen ? "visible" : "invisible md:visible"
                      }`}
                    >
                      <ul className="space-y-2 pt-3 md:pt-0">
                        {items.map((item: any) => (
                          <li key={item.name}>
                            {item.href ? (
                              <Link
                                href={item.href}
                                target={item.external ? "_blank" : undefined}
                                className="text-black dark:text-gray-300 hover:text-white transition-colors group"
                              >
                                <div>
                                  <Text
                                    className="group-hover:text-primary font-semibold"
                                    level="span"
                                  >
                                    {item.name}
                                    {item.external && " ↗"}
                                  </Text>
                                  <br />
                                  <Text
                                    className="text-xs text-gray-500 dark:text-gray-400"
                                    level="span"
                                  >
                                    {item.description}
                                  </Text>
                                </div>
                              </Link>
                            ) : (
                              <div className="text-gray-800 dark:text-gray-300">
                                <Text className="font-semibold" level="span">
                                  {item.name}
                                </Text>
                                <br />
                                <Text
                                  className="text-xs text-gray-500 dark:text-gray-400"
                                  level="span"
                                >
                                  {item.description}
                                </Text>
                              </div>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom Section */}
        <div
          className={
            isMini ? "" : "border-t border-gray-300 dark:border-gray-800 pt-4"
          }
        >
          <FlexContainer
            className="flex-col md:flex-row justify-between items-center gap-2 md:gap-4"
            justifyCenter={false}
          >
            <div className="flex flex-col md:flex-row items-center gap-2 md:gap-4">
              <Text
                className="text-gray-600 dark:text-gray-400 text-center md:text-left text-sm md:text-base"
                level="p"
              >
                © {currentYear} The Boring Education. All rights reserved.
              </Text>
              <Text
                className="text-gray-600 dark:text-gray-400 hidden md:block"
                level="span"
              >
                |
              </Text>
              <Text
                className="text-gray-600 dark:text-gray-400 text-sm md:text-base"
                level="p"
              >
                Built with ❤️ in 🇮🇳
              </Text>
            </div>

            <div className="flex items-center gap-4">
              <Text
                className="text-gray-600 dark:text-gray-400 text-xs"
                level="span"
              >
                Made for developers, by developers
              </Text>
            </div>
          </FlexContainer>
        </div>

        {/* SEO Enhancement */}
        <div className="sr-only">
          <Text level="span">
            The Boring Education - Tech education platform offering free
            programming courses, interview preparation, project-based learning,
            portfolio development, and comprehensive tools for software
            engineers. Learn JavaScript, React, Node.js, Python, DSA, System
            Design, and more with our interactive platform.
          </Text>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
