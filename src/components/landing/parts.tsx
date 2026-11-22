"use client";

import { useEffect, useRef, useState } from "react";

/** Fades and lifts its children in once, as they enter the viewport. Visible without script. */
export function Reveal({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`reveal ${seen ? "in" : ""} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/** The mask from the logo, drawn to fit a frame. */
export function Mask({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <path d="M14 20c6-8 30-8 36 0-2 14-8 26-18 32C22 46 16 34 14 20Z" fill="#E8E9EA" />
      <path d="M24 28c3 3 13 3 16 0" stroke="#0E0D0C" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}
