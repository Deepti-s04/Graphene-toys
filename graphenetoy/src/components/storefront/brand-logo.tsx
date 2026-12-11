"use client";

import Image from "next/image";
import { useEffect, useRef, type PointerEvent } from "react";

import { cn } from "@/lib/utils";

const LOGO_SRC = "/brand/graphene-toys-logo.jpg";
// Matches the artwork's `scale-[1.18]` crop inside the round badge.
const LOGO_CROP = 1.18;
// How much the badge grows on hover (`hover:scale-[1.8]` below).
const HOVER_SCALE = 1.8;
// Lens: peak extra magnification under the cursor, and how wide (0–1 of the logo) it reaches.
const LENS_POWER = 2.2;
const LENS_WIDTH = 0.22;
const WARP_STEPS = 256;

// Fish-eye lookup for one axis: for an output position (0–1) gives the source position (0–1).
// Both ends stay fixed, so the whole logo is always visible: the part near `focus` is
// stretched and the rest is squeezed, more the farther it is from the cursor.
function buildWarp(focus: number, power: number, out: Float32Array) {
  const cumulative = new Float32Array(WARP_STEPS + 1);
  for (let i = 1; i <= WARP_STEPS; i++) {
    const s = (i - 0.5) / WARP_STEPS;
    const d = (s - focus) / LENS_WIDTH;
    cumulative[i] = cumulative[i - 1] + 1 + power * Math.exp(-d * d);
  }
  const total = cumulative[WARP_STEPS];
  let k = 0;
  for (let j = 0; j <= WARP_STEPS; j++) {
    const u = (j / WARP_STEPS) * total;
    while (k < WARP_STEPS - 1 && cumulative[k + 1] < u) k++;
    const span = cumulative[k + 1] - cumulative[k] || 1;
    out[j] = (k + Math.min(1, Math.max(0, (u - cumulative[k]) / span))) / WARP_STEPS;
  }
}

function sampleWarp(table: Float32Array, u: number) {
  const x = Math.min(1, Math.max(0, u)) * WARP_STEPS;
  const i = Math.min(WARP_STEPS - 1, Math.floor(x));
  return table[i] + (table[i + 1] - table[i]) * (x - i);
}

type Lens = {
  img: HTMLImageElement | null;
  strip: HTMLCanvasElement | null;
  frame: number;
  hovering: boolean;
  fx: number;
  fy: number;
  tx: number;
  ty: number;
  power: number;
  warpX: Float32Array;
  warpY: Float32Array;
};

// Magnifying glass that follows the cursor (used by the header logo).
function useLens() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lens = useRef<Lens>({
    img: null,
    strip: null,
    frame: 0,
    hovering: false,
    fx: 0.5,
    fy: 0.5,
    tx: 0.5,
    ty: 0.5,
    power: 0,
    warpX: new Float32Array(WARP_STEPS + 1),
    warpY: new Float32Array(WARP_STEPS + 1),
  });

  useEffect(() => {
    const state = lens.current;
    return () => cancelAnimationFrame(state.frame);
  }, []);

  function draw() {
    const state = lens.current;
    const canvas = canvasRef.current;
    const img = state.img;
    if (!canvas || !img || !img.complete || !img.naturalWidth) return;

    const size = Math.round(canvas.clientWidth * HOVER_SCALE * (window.devicePixelRatio || 1));
    if (canvas.width !== size) canvas.width = canvas.height = size;
    // Tall intermediate strip so stretched rows stay sharp in the second pass.
    const stripHeight = size * 3;
    const strip = (state.strip ??= document.createElement("canvas"));
    if (strip.width !== size || strip.height !== stripHeight) {
      strip.width = size;
      strip.height = stripHeight;
    }
    const stripCtx = strip.getContext("2d");
    const ctx = canvas.getContext("2d");
    if (!stripCtx || !ctx) return;

    // Same crop as the static badge: centred square, then the 1.18× zoom.
    const side = Math.min(img.naturalWidth, img.naturalHeight) / LOGO_CROP;
    const srcX = (img.naturalWidth - side) / 2;
    const srcY = (img.naturalHeight - side) / 2;

    buildWarp(state.fx, state.power, state.warpX);
    buildWarp(state.fy, state.power, state.warpY);

    // Pass 1: warp across (column by column).
    stripCtx.imageSmoothingQuality = "high";
    stripCtx.clearRect(0, 0, size, stripHeight);
    for (let j = 0; j < size; j++) {
      const a = sampleWarp(state.warpX, j / size);
      const b = sampleWarp(state.warpX, (j + 1) / size);
      stripCtx.drawImage(img, srcX + a * side, srcY, Math.max((b - a) * side, 0.01), side, j, 0, 1, stripHeight);
    }
    // Pass 2: warp down (row by row).
    ctx.imageSmoothingQuality = "high";
    ctx.clearRect(0, 0, size, size);
    for (let i = 0; i < size; i++) {
      const a = sampleWarp(state.warpY, i / size);
      const b = sampleWarp(state.warpY, (i + 1) / size);
      ctx.drawImage(strip, 0, a * stripHeight, size, Math.max((b - a) * stripHeight, 0.01), 0, i, size, 1);
    }
  }

  function tick() {
    const state = lens.current;
    const targetPower = state.hovering ? LENS_POWER : 0;
    state.fx += (state.tx - state.fx) * 0.25;
    state.fy += (state.ty - state.fy) * 0.25;
    state.power += (targetPower - state.power) * 0.15;
    draw();

    const settled =
      Math.abs(state.tx - state.fx) < 0.001 &&
      Math.abs(state.ty - state.fy) < 0.001 &&
      Math.abs(targetPower - state.power) < 0.01;
    if (!state.hovering && settled) {
      state.power = 0;
      state.frame = 0;
      if (canvasRef.current) canvasRef.current.style.opacity = "0";
      return;
    }
    state.frame = settled ? 0 : requestAnimationFrame(tick);
  }

  function run() {
    const state = lens.current;
    if (!state.frame) state.frame = requestAnimationFrame(tick);
  }

  function aim(event: PointerEvent<HTMLSpanElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const state = lens.current;
    state.tx = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    state.ty = Math.min(1, Math.max(0, (event.clientY - box.top) / box.height));
  }

  function onPointerEnter(event: PointerEvent<HTMLSpanElement>) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const state = lens.current;
    if (!state.img) {
      state.img = new window.Image();
      state.img.src = LOGO_SRC;
      state.img.decode().then(run, () => {});
    }
    state.hovering = true;
    aim(event);
    state.fx = state.tx;
    state.fy = state.ty;
    if (canvasRef.current) canvasRef.current.style.opacity = "1";
    run();
  }

  function onPointerMove(event: PointerEvent<HTMLSpanElement>) {
    if (!lens.current.hovering) return;
    aim(event);
    run();
  }

  function onPointerLeave() {
    const state = lens.current;
    state.hovering = false;
    state.tx = 0.5;
    state.ty = 0.5;
    run();
  }

  return { canvasRef, onPointerEnter, onPointerMove, onPointerLeave };
}

// The Graphene Toys logo (public/brand/graphene-toys-logo.jpg), shown in a round badge
// exactly as the Stitch design crops it. Do not replace the artwork.
export function BrandLogo({
  size = "md",
  preload = false,
  pop = false,
}: {
  size?: "sm" | "md" | "lg";
  preload?: boolean;
  // Magnifying-glass hover: the badge swells and a lens follows the cursor. The whole logo
  // stays visible; the part under the pointer is enlarged and the rest gets smaller with
  // distance. Keyboard focus of a parent link marked `group` only swells the badge.
  pop?: boolean;
}) {
  const { canvasRef, ...lensHandlers } = useLens();

  return (
    <span
      {...(pop ? lensHandlers : {})}
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-light-primary/20 bg-light-surface-container-low",
        size === "lg" ? "h-14 w-14" : size === "md" ? "h-11 w-11" : "h-10 w-10",
        // Grows downward, away from the top of the screen. The rim disappears while zoomed.
        pop &&
          "relative z-10 origin-[50%_15%] transition-[transform,border-color] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-[1.8] hover:border-transparent group-focus-visible:scale-[1.8] group-focus-visible:border-transparent motion-reduce:transition-none motion-reduce:hover:scale-100",
      )}
    >
      <Image
        src={LOGO_SRC}
        alt="Graphene Toys logo"
        width={pop ? 240 : 112}
        height={pop ? 240 : 112}
        preload={preload}
        className="h-full w-full scale-[1.18] object-cover"
      />
      {pop && (
        <canvas
          ref={canvasRef}
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full rounded-full opacity-0"
        />
      )}
    </span>
  );
}
