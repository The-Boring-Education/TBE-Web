import { ANALYTICS_EVENTS, trackEvent } from '@tbe/analytics';
import { getAccessToken } from '@tbe/auth';
import {
  FlexContainer,
  OnboardingLayout,
  OnboardingProgressBar,
  SectionHeaderContainer,
  SEO,
  StepNavigation,
  StepOccupation,
  StepPhoneNumber,
  StepUsage,
  StepUsername,
  Toast,
} from '@tbe/components';
import { routes } from '@tbe/constants';
import {
  useApi,
  useReferralValidation,
  useSiteSettings,
  useUser,
} from '@tbe/hooks';
import type { PageProps } from '@tbe/interface';
import {
  clearReferralAttribution,
  getPreFetchProps,
  getRedirectUrl,
  getStoredReferralCode,
  isPossibleMobileNumber,
  normalizeReferralCode,
  splitContactNumber,
} from '@tbe/utils';
import { useRouter } from 'next/router';
import { Fragment, useEffect, useState } from 'react';

const steps = [StepUsername, StepOccupation, StepUsage, StepPhoneNumber];

const OnboardingPage = ({ seoMeta }: PageProps) => {
  const router = useRouter();
  const { user, updateSession } = useUser();
  const { makeRequest } = useApi('onboarding');
  const { settings } = useSiteSettings();

  const [currentStep, setCurrentStep] = useState(0);
  const [form, setForm] = useState({
    userName: '',
    occupation: '',
    purpose: [] as string[],
    contactNo: '+91',
    referralCode: '',
  });
  const [initialRefFromLink, setInitialRefFromLink] = useState<string | null>(
    null,
  );
  const [isUsernameAvailable, setIsUsernameAvailable] =
    useState<boolean>(false);
  const [toast, setToast] = useState<{
    message: string;
    type?: 'success' | 'error';
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const referralValidation = useReferralValidation({
    code: form.referralCode,
    enabled: settings.referralSystem,
    token: getAccessToken() ?? undefined,
  });

  useEffect(() => {
    if (!router.isReady) return;
    const rawQueryRef = Array.isArray(router.query.ref)
      ? router.query.ref[0]
      : router.query.ref;
    const prefillRef =
      normalizeReferralCode(rawQueryRef) || getStoredReferralCode();
    if (prefillRef) {
      setInitialRefFromLink(prefillRef);
      setForm((prev) =>
        prev.referralCode ? prev : { ...prev, referralCode: prefillRef },
      );
    }
  }, [router.isReady, router.query.ref]);

  useEffect(() => {
    if (user?.isOnboarded) {
      const redirectTo = getRedirectUrl();
      router.replace(redirectTo);
    }
  }, [user?.isOnboarded, router]);

  const { userName, occupation, purpose, contactNo } = form;

  const handleNext = () =>
    setCurrentStep((prev) => Math.min(prev + 1, steps.length - 1));

  const handleBack = () => setCurrentStep((prev) => Math.max(prev - 1, 0));

  const handleSubmit = async () => {
    if (!user?.id || isSubmitting) return;

    setIsSubmitting(true);

    try {
      const trimmedReferral = form.referralCode.trim();
      const payload = {
        userName: form.userName,
        occupation: form.occupation,
        purpose: form.purpose,
        contactNo: form.contactNo,
        isOnboarded: true,
        ...(trimmedReferral ? { referralCode: trimmedReferral } : {}),
      };

      const { status } = await makeRequest({
        url: `${routes.api.onboard}?userId=${user.id}`,
        method: 'POST',
        body: payload,
      });

      if (status) {
        clearReferralAttribution();
        const appliedCode = normalizeReferralCode(trimmedReferral);
        if (appliedCode) {
          try {
            trackEvent(ANALYTICS_EVENTS.REFERRAL_CODE_APPLY, {
              source: 'platform_onboarding',
              via:
                initialRefFromLink && initialRefFromLink === appliedCode
                  ? 'link'
                  : 'manual',
            });
          } catch {}
        }
        setToast({
          message: 'Onboarding completed successfully!',
          type: 'success',
        });

        // Update the session to reflect the new onboarding status
        await updateSession();

        // Add a small delay to ensure session is updated
        setTimeout(() => {
          const redirectTo = getRedirectUrl();
          router.push(redirectTo);
        }, 500);
      }
    } catch {
      setToast({
        message: 'Something went wrong. Please try again.',
        type: 'error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const isValidStep = (): boolean => {
    switch (currentStep) {
      case 0:
        return (
          userName.length > 2 &&
          isUsernameAvailable &&
          referralValidation.isValidForSubmit &&
          !referralValidation.checking
        );
      case 1:
        return occupation.trim().length > 0;
      case 2:
        return purpose.length > 0;
      case 3: {
        const [code, number] = splitContactNumber(contactNo);
        return isPossibleMobileNumber(code, number);
      }
      default:
        return false;
    }
  };

  const renderStep = () => {
    const updateForm = (key: keyof typeof form, value: any) =>
      setForm((prev) => ({ ...prev, [key]: value }));

    switch (currentStep) {
      case 0:
        return (
          <StepUsername
            setIsUsernameAvailable={setIsUsernameAvailable}
            userName={userName}
            onChange={(val) => updateForm('userName', val)}
          />
        );
      case 1:
        return (
          <StepOccupation
            value={occupation}
            onChange={(val) => updateForm('occupation', val)}
          />
        );
      case 2:
        return (
          <StepUsage
            selected={purpose}
            onChange={(val) => updateForm('purpose', val)}
          />
        );
      case 3: {
        const [code, number] = splitContactNumber(contactNo);
        return (
          <StepPhoneNumber
            countryCode={code}
            phoneNumber={number}
            onChangeCode={(val) => updateForm('contactNo', `${val} ${number}`)}
            onChangeNumber={(val) => {
              const cleanNumber = val.replace(/\D/g, '');
              updateForm('contactNo', `${code} ${cleanNumber}`);
            }}
          />
        );
      }
      default:
        return null;
    }
  };

  return (
    <Fragment>
      <SEO seoMeta={seoMeta} />
      <OnboardingLayout>
        <FlexContainer className='gap-6' direction='col' fullWidth>
          <FlexContainer className='gap-3' direction='col'>
            <SectionHeaderContainer
              focusText='Your Tech Journey'
              heading="Let's Start "
              headingLevel={4}
              subtext="Let's get to know you better"
            />
            <OnboardingProgressBar
              currentStep={currentStep}
              totalSteps={steps.length}
            />
          </FlexContainer>
          {renderStep()}
          {currentStep === 0 && settings.referralSystem && (
            <div className='w-full space-y-1.5'>
              <label
                htmlFor='platform-referral-code'
                className='block text-xs sm:text-sm font-medium text-gray-700'
              >
                Referral Code (Optional)
              </label>
              <input
                id='platform-referral-code'
                type='text'
                value={form.referralCode}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    referralCode: e.target.value.toUpperCase(),
                  }))
                }
                placeholder='e.g. TBE-7K2M'
                autoComplete='off'
                className='w-full px-3 py-2 border border-gray-300 rounded-lg text-sm uppercase focus:outline-none focus:ring-1 focus:ring-black'
              />
              {referralValidation.message && (
                <p
                  className={`text-xs font-medium ${
                    referralValidation.checking
                      ? 'text-blue-600'
                      : referralValidation.isValidForSubmit
                        ? 'text-emerald-600'
                        : 'text-red-600'
                  }`}
                >
                  {referralValidation.message}
                </p>
              )}
            </div>
          )}
          <StepNavigation
            currentStep={currentStep}
            isLastStep={currentStep === steps.length - 1}
            isValid={isValidStep()}
            onBack={handleBack}
            onNext={handleNext}
            onSubmit={handleSubmit}
            isLoading={isSubmitting}
          />
        </FlexContainer>
      </OnboardingLayout>

      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </Fragment>
  );
};

export const getStaticProps = async () => ({
  ...(await getPreFetchProps({ slug: routes.onboarding })),
});

export default OnboardingPage;
