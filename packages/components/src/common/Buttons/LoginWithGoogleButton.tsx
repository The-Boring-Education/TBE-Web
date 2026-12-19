import { ANALYTICS_EVENTS, trackEvent } from "@tbe/analytics";
import { useAuth } from "@tbe/auth";
import type { LoginWithGoogleBtnProps } from "@tbe/interface";

import Button from "./Button";

const LoginWithGoogleButton = ({ text = "Login" }: LoginWithGoogleBtnProps) => {
  const { isAuthenticated, isLoading, signIn } = useAuth();

  if (isAuthenticated || isLoading) return <></>;

  return (
    <Button
      text={text}
      variant="PRIMARY"
      suppressGlobalUiClick
      onClick={() => {
        trackEvent(ANALYTICS_EVENTS.LOGIN_CLICK, {
          method: "google",
          label: text,
          source: "login_with_google_button",
        });

        signIn("google");
      }}
    />
  );
};

export default LoginWithGoogleButton;
