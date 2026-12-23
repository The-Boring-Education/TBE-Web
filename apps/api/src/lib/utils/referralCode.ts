import { randomInt } from "node:crypto";

import {
  REFERRAL_CODE_ALPHABET,
  REFERRAL_CODE_PREFIX,
  REFERRAL_CODE_SUFFIX_LENGTH,
} from "@tbe/constants";

/** A random `TBE-XXXX` Referral Code; never derived from the learner's name or userName. */
export const generateReferralCode = (): string => {
  let suffix = "";
  for (let i = 0; i < REFERRAL_CODE_SUFFIX_LENGTH; i += 1) {
    suffix += REFERRAL_CODE_ALPHABET.charAt(
      randomInt(REFERRAL_CODE_ALPHABET.length),
    );
  }
  return `${REFERRAL_CODE_PREFIX}${suffix}`;
};
