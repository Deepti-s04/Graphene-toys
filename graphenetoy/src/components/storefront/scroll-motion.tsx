"use client";

import { MotionConfig, motion, useScroll, useSpring, type Variants } from "motion/react";
import type { ReactNode } from "react";

// Scroll animations for the landing page, built on Motion (motion.dev).
// `reducedMotion="user"` turns movement off for people who ask their OS for less motion.

const REVEAL: Variants = {
  hidden: { opacity: 0, y: 56, scale: 0.97 },
  shown: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: "spring", stiffness: 90, damping: 18, mass: 0.9 },
  },
};

/** Wraps landing-page sections: each rises, settles and fades in the first time it scrolls into view. */
export function ScrollMotion({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

export function Reveal({ children }: { children: ReactNode }) {
  return (
    <motion.div
      variants={REVEAL}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, amount: 0.15, margin: "0px 0px -8% 0px" }}
    >
      {children}
    </motion.div>
  );
}

/** Thin bar under the very top of the page that fills as you scroll. */
export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-1 origin-left bg-light-primary"
    />
  );
}
