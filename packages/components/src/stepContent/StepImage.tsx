/** An image with required alt text and an optional caption. */
const StepImage = ({
  src,
  alt,
  caption,
}: {
  src: string;
  alt: string;
  caption?: string;
}) => (
  <figure className="my-6">
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className="mx-auto max-h-[480px] w-auto max-w-full rounded-xl border border-slate-200 dark:border-slate-700"
    />
    {caption && (
      <figcaption className="mt-2 text-center text-sm text-slate-500 dark:text-slate-400">
        {caption}
      </figcaption>
    )}
  </figure>
);

export default StepImage;
