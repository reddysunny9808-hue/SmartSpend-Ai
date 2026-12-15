import React, { useEffect, useRef, useState } from "react";
import { formatCurrency } from "../lib/analytics";

interface AnimatedCurrencyProps {
  value: number;
  showSign?: boolean;
  className?: string;
}

export function AnimatedCurrency({
  value,
  showSign = false,
  className = "",
}: AnimatedCurrencyProps) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      prevRef.current = value;
      setDisplay(value);
      return;
    }

    const from = prevRef.current;
    const to = value;
    prevRef.current = value;

    if (Math.abs(to - from) < 0.01) {
      setDisplay(to);
      return;
    }

    const duration = 360;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // easeOutExpo settling curve
      const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
      setDisplay(from + (to - from) * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(to);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  return <span className={`font-mono tabular-nums ${className}`}>{formatCurrency(display, showSign)}</span>;
}
