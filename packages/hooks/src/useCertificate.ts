import { ANALYTICS_EVENTS, trackEvent } from "@tbe/analytics";
import { toPng } from "html-to-image";
import { useRef } from "react";

import useUser from "./useUser";

const useCertificate = () => {
  const { user } = useUser();

  const certificateRef = useRef<HTMLDivElement>(null);

  const handleDownload = async (label: string) => {
    if (!user) return;
    if (certificateRef.current) {
      try {
        trackEvent(ANALYTICS_EVENTS.CERTIFICATE_DOWNLOAD, {
          certificate_name: label,
          source: "certificate_page",
        });

        const dataUrl = await toPng(certificateRef.current, { quality: 1 });
        const link = document.createElement("a");
        link.href = dataUrl;
        link.download = `${user.name}-${label}-certificate.png`;
        link.click();
      } catch (error) {
        // Certificate generation failed - could be improved with user notification
        throw new Error("Failed to generate certificate. Please try again.");
      }
    }
  };

  return {
    certificateRef,
    handleDownload,
  };
};

export default useCertificate;
