import { useEffect, useRef, useState } from 'react';

interface CrossfadeImageProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  decoding?: 'async' | 'sync' | 'auto';
  durationMs?: number;
  className?: string;
  imgClassName?: string;
}

/**
 * Lightweight image crossfade that fetches ONLY one <img> on initial mount
 * (preserving LCP) and smoothly fades incoming images over the previous frame
 * when tone or artwork changes. Respects prefers-reduced-motion automatically.
 */
export function CrossfadeImage({
  src,
  alt,
  width,
  height,
  loading = 'lazy',
  fetchPriority,
  decoding = 'async',
  durationMs = 300,
  className = '',
  imgClassName = 'h-full w-full object-cover',
}: CrossfadeImageProps) {
  const [currentSrc, setCurrentSrc] = useState(src);
  const [prevSrc, setPrevSrc] = useState<string | null>(null);
  const [incomingVisible, setIncomingVisible] = useState(true);
  const currentSrcRef = useRef(src);

  useEffect(() => {
    if (src === currentSrcRef.current) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      currentSrcRef.current = src;
      setPrevSrc(null);
      setCurrentSrc(src);
      setIncomingVisible(true);
      return;
    }

    const outgoing = currentSrcRef.current;
    currentSrcRef.current = src;
    setPrevSrc(outgoing);
    setCurrentSrc(src);
    setIncomingVisible(false);

    const rafId = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => setIncomingVisible(true));
    });
    const timerId = window.setTimeout(() => {
      setPrevSrc(null);
    }, durationMs + 40);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [src, durationMs]);

  return (
    <div className={`relative h-full w-full overflow-hidden ${className}`}>
      {prevSrc && (
        <img
          src={prevSrc}
          alt=""
          aria-hidden="true"
          width={width}
          height={height}
          decoding="async"
          className={`pointer-events-none absolute inset-0 ${imgClassName}`}
        />
      )}
      <img
        src={currentSrc}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding={decoding}
        style={{
          opacity: prevSrc ? (incomingVisible ? 1 : 0) : 1,
          transitionProperty: prevSrc ? 'opacity' : 'none',
          transitionDuration: `${durationMs}ms`,
          transitionTimingFunction: 'ease-out',
        }}
        className={`relative z-[1] ${imgClassName}`}
      />
    </div>
  );
}
