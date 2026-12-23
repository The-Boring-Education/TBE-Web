import { Footer, Navbar } from "@tbe/components";
import { routes } from "@tbe/constants";
import type { PageLayoutProps } from "@tbe/interface";
import { motion } from "framer-motion";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";

const PageLayout = ({ children }: PageLayoutProps) => {
  let router: any = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    router = useRouter();
  } catch {
    // App Router or RouterContext not mounted
  }
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    if (!isClient || !router?.events) return;

    const handleRouteChange = () => {
      window.scrollTo(0, 0);
    };

    router.events.on("routeChangeComplete", handleRouteChange);

    return () => {
      router.events.off("routeChangeComplete", handleRouteChange);
    };
  }, [isClient, router?.events]);

  const isExcludedRoute =
    router?.pathname === routes.checkout ||
    router?.pathname === routes.paymentStatus ||
    router?.pathname === routes.login ||
    router?.pathname === "/profile" ||
    router?.pathname === "/user/profile" ||
    Boolean(router?.pathname?.endsWith("/profile")) ||
    Boolean(router?.pathname?.includes("/profile")) ||
    router?.pathname === routes.learn ||
    router?.pathname === "/learn" ||
    Boolean(router?.pathname?.startsWith("/learn")) ||
    Boolean(router?.pathname?.includes("/learn")) ||
    router?.pathname === "/quizzes/[id]" ||
    router?.pathname === "/quizzes/quiz/[id]" ||
    Boolean(router?.pathname?.startsWith("/quizzes/quiz/"));

  if (isExcludedRoute) {
    return (
      <main className="bg-lightBG dark:bg-[#131316] flex min-h-screen flex-col">
        {children}
      </main>
    );
  }

  return (
    <main className="bg-lightBG flex flex-col min-h-screen">
      <Navbar />
      <motion.div
        animate={{ opacity: 1, scale: 1 }}
        className="flex-1 pt-20"
        exit={{ opacity: 0, scale: 0.98 }}
        initial={
          router?.pathname === `${routes.shiksha}/[courseSlug]`
            ? false
            : { opacity: 0, scale: 0.98 }
        }
        transition={{ duration: 0.6, ease: "easeInOut" }}
      >
        {children}
      </motion.div>
      <Footer />
    </main>
  );
};

export default PageLayout;
