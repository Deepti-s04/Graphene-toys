// PLACEHOLDER product-page details (play guide, box contents, specs) for the sample toys,
// until the catalog module stores real product data (M2). Specs and safety notes here are
// illustrative: confirm every value against the actual product and its certification
// paperwork before launch.

export type ToyDetails = {
  /** Only for toys that need a little setup. Plush and dolls skip the play guide. */
  playSteps?: [string, string, string];
  inTheBox: string[];
  specs: { label: string; value: string }[];
  safety: string[];
};

export const TOY_DETAILS: Record<string, ToyDetails> = {
  "circuit-kit": {
    playSteps: [
      "Unbox and sort the colour-coded parts on the play mat",
      "Follow the picture guide to build your first blinking circuit",
      "Remix the parts and invent your own gadgets",
    ],
    inTheBox: ["Breadboard", "40 jumper wires", "12 LEDs in 4 colours", "Programmable board + USB cable", "Illustrated project guide"],
    specs: [
      { label: "Age", value: "9–12 years" },
      { label: "Pieces", value: "75+" },
      { label: "Power", value: "USB, no batteries needed" },
      { label: "Box size", value: "28 × 20 × 6 cm" },
    ],
    safety: ["Low-voltage parts only", "Contains small parts: not for children under 3"],
  },
  "train-track": {
    playSteps: [
      "Lay out the straight and curved pieces",
      "Click the joins together to make a loop",
      "Hook up the magnetic carriages and roll",
    ],
    inTheBox: ["24 beechwood track pieces", "1 bridge", "3 magnetic carriages", "Layout ideas card"],
    specs: [
      { label: "Age", value: "3–5 years" },
      { label: "Material", value: "Beechwood, water-based paint" },
      { label: "Pieces", value: "28" },
      { label: "Box size", value: "40 × 30 × 8 cm" },
    ],
    safety: ["Smooth, sanded edges", "Non-toxic water-based paint"],
  },
  "fox-plush": {
    inTheBox: ["1 Fluffy Fox plush", "Gift tag"],
    specs: [
      { label: "Age", value: "0+ years" },
      { label: "Height", value: "30 cm" },
      { label: "Material", value: "Soft polyester plush, fibre fill" },
      { label: "Care", value: "Machine washable, gentle cycle" },
    ],
    safety: ["Embroidered eyes, no loose parts", "Double-stitched seams"],
  },
  "number-blocks": {
    playSteps: ["Tip out the blocks and sort them by colour", "Stack towers from 1 to 10", "Play the counting games on the guide card"],
    inTheBox: ["30 chunky wooden blocks", "Cotton storage bag", "Counting games card"],
    specs: [
      { label: "Age", value: "0–2 years" },
      { label: "Material", value: "Wood, water-based paint" },
      { label: "Block size", value: "4 cm" },
      { label: "Pieces", value: "30" },
    ],
    safety: ["Blocks too large to swallow", "Rounded corners"],
  },
  pachisi: {
    playSteps: ["Unfold the board and pick your colour", "Roll the cowries to move your pieces", "Race all four home first to win"],
    inTheBox: ["Folding cloth board", "16 wooden pieces", "7 cowrie shells", "Rules booklet"],
    specs: [
      { label: "Age", value: "13+ years" },
      { label: "Players", value: "2–4" },
      { label: "Play time", value: "30–60 minutes" },
      { label: "Board size", value: "60 × 60 cm unfolded" },
    ],
    safety: ["Contains small parts: not for children under 3"],
  },
  "pastel-box": {
    playSteps: ["Open the tin and pick your colours", "Sketch, then blend with a fingertip", "Layer colours to make new shades"],
    inTheBox: ["48 oil pastels", "Metal storage tin", "Blending tips card"],
    specs: [
      { label: "Age", value: "3–5 years" },
      { label: "Colours", value: "48" },
      { label: "Tin size", value: "22 × 15 × 2 cm" },
    ],
    safety: ["Non-toxic pigments", "Adult supervision recommended for under 5s"],
  },
  "balance-bike": {
    playSteps: ["Set the seat so both feet touch the ground", "Walk the bike, then glide", "Lift your feet and balance"],
    inTheBox: ["Bike frame", "2 wheels (pre-fitted)", "Handlebar", "Allen key", "Setup guide"],
    specs: [
      { label: "Age", value: "3–5 years" },
      { label: "Weight", value: "3.2 kg" },
      { label: "Seat height", value: "32–42 cm" },
      { label: "Max rider weight", value: "30 kg" },
    ],
    safety: ["Always wear a helmet", "Adult supervision required"],
  },
  "retro-robot": {
    playSteps: ["Turn the key a few times", "Set the robot on a flat surface", "Watch it march, then race a friend's"],
    inTheBox: ["1 tin wind-up robot", "Wind-up key", "Display stand"],
    specs: [
      { label: "Age", value: "6–8 years" },
      { label: "Height", value: "15 cm" },
      { label: "Material", value: "Tin with clockwork motor" },
      { label: "Power", value: "Wind-up, no batteries" },
    ],
    safety: ["Folded tin edges", "Not for children under 3"],
  },
};

export function detailsForToy(toyId: string): ToyDetails {
  return TOY_DETAILS[toyId] ?? { inTheBox: [], specs: [], safety: [] };
}
