/** A privacy-enhanced, lazy-loaded YouTube embed. The provider stays behind this one component. */
const Video = ({
  id,
  title,
  start,
}: {
  provider?: string;
  id: string;
  title?: string;
  start?: string;
}) => {
  const seconds = start && /^\d+$/.test(start) ? Number(start) : 0;
  const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}${
    seconds ? `?start=${seconds}` : ""
  }`;

  return (
    <figure className="my-6">
      <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
        <iframe
          src={src}
          title={title || "Video"}
          loading="lazy"
          className="absolute inset-0 h-full w-full"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
      {title && (
        <figcaption className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          {title}
        </figcaption>
      )}
    </figure>
  );
};

export default Video;
