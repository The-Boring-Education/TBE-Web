import { couponDiscountLabel } from '@tbe/constants';

import { shouldShowCheckoutApplyButton } from './checkoutCouponApplyVisibility';
import {
  formatInr,
  formatShortDate,
  quotePriceAfterCoupon,
} from './formatters';
import type { CheckoutQuote, PricingBannerRow } from './types';

type CheckoutDiscountSectionProps = {
  couponDraft: string;
  onCouponDraftChange: (value: string) => void;
  onApply: () => void;
  onRemove: () => void;
  hasCouponInUrl: boolean;
  quote: CheckoutQuote | null;
  couponApplyError: string | null;
  activeBannerMatch: PricingBannerRow | null;
  otherPricingBanners: PricingBannerRow[];
  bannersError: boolean;
  onUseOffer: (code: string) => void;
  isDark?: boolean;
};

export const CheckoutDiscountSection = ({
  couponDraft,
  onCouponDraftChange,
  onApply,
  onRemove,
  hasCouponInUrl,
  quote,
  couponApplyError,
  activeBannerMatch,
  otherPricingBanners,
  bannersError,
  onUseOffer,
  isDark = false,
}: CheckoutDiscountSectionProps) => {
  const showApplyButton = shouldShowCheckoutApplyButton(
    quote?.couponCode,
    couponDraft,
    couponApplyError,
  );

  return (
    <div
      className={`rounded-lg border p-2 ${isDark ? 'border-zinc-800/80 bg-zinc-900/30' : 'border-slate-200 bg-white'}`}
    >
      <label
        htmlFor='checkout-coupon-code'
        className={`text-xs font-medium ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}
      >
        Coupon code
      </label>

      <div
        className={`mt-1 flex h-9 items-center overflow-hidden rounded-md border focus-within:ring-2 ${
          isDark
            ? 'border-zinc-700 bg-zinc-800/60 focus-within:ring-[#FF5757]/60'
            : 'border-slate-300 bg-white focus-within:ring-indigo-500'
        }`}
      >
        <input
          id='checkout-coupon-code'
          type='text'
          value={couponDraft}
          onChange={(e) => onCouponDraftChange(e.target.value.toUpperCase())}
          placeholder='Enter code'
          className={`h-full flex-1 min-w-0 bg-transparent border-0 px-1 text-sm font-mono focus:outline-none focus:ring-0 ${
            isDark
              ? 'text-zinc-100 placeholder:text-zinc-600'
              : 'text-slate-800 placeholder:text-slate-400'
          }`}
          maxLength={20}
          autoComplete='off'
          name='coupon'
        />
        {showApplyButton && (
          <button
            type='button'
            onClick={onApply}
            className={`h-full shrink-0 border-l px-2 text-xs font-semibold transition-colors ${
              isDark
                ? 'border-zinc-700 bg-zinc-800 text-[#FF5757] hover:bg-zinc-750'
                : 'border-slate-200 bg-slate-50 text-indigo-600 hover:bg-slate-100'
            }`}
          >
            Apply
          </button>
        )}
        {hasCouponInUrl && (
          <button
            type='button'
            onClick={onRemove}
            aria-label='Remove coupon'
            className={`h-full shrink-0 border-l px-2 text-xs transition-colors ${
              isDark
                ? 'border-zinc-700 bg-zinc-800 text-zinc-500 hover:text-zinc-300'
                : 'border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-600'
            }`}
          >
            ✕
          </button>
        )}
      </div>

      {couponApplyError ? (
        <p
          className={`mt-1 text-xs ${isDark ? 'text-red-400' : 'text-red-600'}`}
          role='alert'
        >
          {couponApplyError}
        </p>
      ) : null}

      {quote?.couponCode && !couponApplyError ? (
        <p
          className={`mt-1.5 text-xs ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}
          role='status'
        >
          <span
            className={`mr-1 ${isDark ? 'text-[#FF5757]' : 'text-emerald-600'}`}
            aria-hidden
          >
            ✓
          </span>
          <span
            className={`font-mono font-semibold ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}
          >
            {quote.couponCode}
          </span>{' '}
          applied
          {(() => {
            const pct =
              quote.discountPercentage ??
              quote.couponDiscountPercentage ??
              activeBannerMatch?.discountPercentage;
            const minVal =
              quote.couponMinimumAmount ??
              activeBannerMatch?.minimumAmount ??
              0;
            const blurb = [
              quote.couponDescription || activeBannerMatch?.description,
              quote.discountType === 'FLAT'
                ? couponDiscountLabel(quote, 'offer')
                : pct != null
                  ? `${pct}% off`
                  : null,
              minVal > 0 ? `minimum order ${formatInr(minVal)}` : null,
            ].filter(Boolean);
            return blurb.length > 0 ? (
              <span className={isDark ? 'text-zinc-400' : 'text-slate-600'}>
                , {blurb.join(', ')}
              </span>
            ) : null;
          })()}
        </p>
      ) : null}
      {quote?.couponCode &&
        !couponApplyError &&
        quote.baseAmount === quotePriceAfterCoupon(quote) && (
          <p
            className={`mt-1 text-xs ${isDark ? 'text-amber-500/90' : 'text-amber-700'}`}
          >
            Code may not apply to this order. You can still check out.
          </p>
        )}

      {otherPricingBanners.length > 0 ? (
        <div
          className={`mt-2 border-t pt-1 ${isDark ? 'border-zinc-800/60' : 'border-slate-100'}`}
        >
          <p
            className={`mb-1 text-xs font-medium ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}
          >
            More offers
          </p>
          <ul className='max-h-32 overflow-y-auto space-y-1 pr-0.5'>
            {otherPricingBanners.map((b) => (
              <li
                key={b.code}
                className={`flex items-center justify-between gap-2 rounded border px-1.5 py-1.5 ${
                  isDark
                    ? 'border-zinc-800 bg-zinc-900/50'
                    : 'border-slate-100 bg-slate-50/60'
                }`}
              >
                <div className='min-w-0 flex-1'>
                  <p
                    className={`text-xs font-medium leading-snug ${isDark ? 'text-zinc-200' : 'text-slate-800'}`}
                  >
                    {b.description?.trim() || couponDiscountLabel(b, 'offer')}
                  </p>
                  <p
                    className={`text-xs ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}
                    title={formatShortDate(b.expiryDate)}
                  >
                    <span className='font-mono'>{b.code}</span>
                    {b.description?.trim()
                      ? `, ${couponDiscountLabel(b, 'offer')}`
                      : null}
                  </p>
                </div>
                <button
                  type='button'
                  onClick={() => onUseOffer(b.code)}
                  className={`shrink-0 px-1 py-1 text-xs font-semibold underline underline-offset-2 ${
                    isDark
                      ? 'text-zinc-400 decoration-zinc-700 hover:text-zinc-200'
                      : 'text-indigo-600 decoration-slate-200 hover:text-indigo-700'
                  }`}
                >
                  Use
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {bannersError ? (
        <p
          className={`mt-3 text-xs ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}
        >
          Offers couldn&apos;t load; you can still type a code.
        </p>
      ) : null}
    </div>
  );
};
