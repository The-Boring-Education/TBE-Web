import type { StorytellerAvatarProps } from "@tbe/interface";
import { useState } from "react";

const SIZES: Record<NonNullable<StorytellerAvatarProps["size"]>, string> = {
  SM: "h-[36px] w-[36px] text-[13px]",
  MD: "h-[44px] w-[44px] text-[15px]",
};

const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "?";

/** A person's photo, falling back to their initials when there's none or it fails to load. */
const StorytellerAvatar = ({
  name,
  photoUrl,
  size = "MD",
  className = "",
}: StorytellerAvatarProps) => {
  const [failed, setFailed] = useState(false);
  const base = `inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#FFF1F1] font-bold text-[#E04848] ring-1 ring-zinc-200 ${SIZES[size]} ${className}`;

  if (!photoUrl || failed) {
    return (
      <span aria-hidden className={base}>
        {initialsOf(name)}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt={name}
      className={`${base} object-cover`}
      loading="lazy"
      referrerPolicy="no-referrer"
      src={photoUrl}
      onError={() => setFailed(true)}
    />
  );
};

export default StorytellerAvatar;
