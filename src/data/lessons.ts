export type Lesson = {
  slug: string;
  title: string;
  japanese: string;
  category: "Animals" | "Flowers" | "Geometric";
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  minutes: number;
  steps: number;
  description: string;
  accent: string;
  shape: "crane" | "butterfly" | "fox" | "lotus" | "dragon" | "boat";
};

export const lessons: Lesson[] = [
  {
    slug: "crane",
    title: "Peace Crane",
    japanese: "Orizuru",
    category: "Animals",
    difficulty: "Beginner",
    minutes: 15,
    steps: 6,
    description: "The timeless Japanese crane, built from a square through six essential folds.",
    accent: "#b21e2b",
    shape: "crane",
  },
  {
    slug: "swallowtail",
    title: "Swallowtail",
    japanese: "Ageha",
    category: "Animals",
    difficulty: "Intermediate",
    minutes: 30,
    steps: 12,
    description: "A poised butterfly that teaches symmetry, reverse folds, and delicate shaping.",
    accent: "#b36a75",
    shape: "butterfly",
  },
  {
    slug: "lotus",
    title: "Quiet Lotus",
    japanese: "Hasu",
    category: "Flowers",
    difficulty: "Intermediate",
    minutes: 35,
    steps: 14,
    description: "Layer soft, repeating petals into a sculptural bloom with a calm rhythm.",
    accent: "#cf8f8a",
    shape: "lotus",
  },
  {
    slug: "fox",
    title: "Kitsune Fox",
    japanese: "Kitsune",
    category: "Animals",
    difficulty: "Beginner",
    minutes: 18,
    steps: 8,
    description: "A playful angular fox for learning clean corners and paired ear folds.",
    accent: "#c26c3b",
    shape: "fox",
  },
  {
    slug: "dragon",
    title: "Ryu Dragon",
    japanese: "Ryū",
    category: "Animals",
    difficulty: "Advanced",
    minutes: 90,
    steps: 42,
    description: "A challenging multi-scale study for confident folders ready to test precision.",
    accent: "#31342f",
    shape: "dragon",
  },
  {
    slug: "boat",
    title: "Harbor Boat",
    japanese: "Fune",
    category: "Geometric",
    difficulty: "Beginner",
    minutes: 10,
    steps: 7,
    description: "A friendly first project that turns mirrored folds into a sturdy little vessel.",
    accent: "#334f5c",
    shape: "boat",
  },
];

export const craneSteps = [
  {
    name: "Begin with calm",
    short: "Place the paper color-side down with one corner pointing toward you.",
    instruction:
      "Set a square sheet on the virtual mat. Rotate the view until the paper reads as a diamond, then take a moment to align the corners.",
    tip: "A perfectly square start makes every later edge easier to match.",
  },
  {
    name: "Diagonal valley fold",
    short: "Bring the bottom corner to the top corner and crease the diagonal.",
    instruction:
      "Lift the near corner and meet it precisely with the far corner. Press from the center outward so the fold does not drift.",
    tip: "Use the orbit control to check that both layers meet before committing the crease.",
  },
  {
    name: "Cross crease",
    short: "Open, rotate, and repeat across the opposite diagonal.",
    instruction:
      "Unfold the sheet, turn it a quarter rotation, and repeat. The two diagonal creases should cross at the exact center.",
    tip: "The crossing point becomes the anchor for the preliminary base.",
  },
  {
    name: "The squash fold",
    short: "Open the top flap, bring its point down, and press it flat.",
    instruction:
      "Lift the upper flap vertically. Open the pocket while guiding its top point toward the lower point, then squash the two new edges symmetrically.",
    tip: "View the fold from the side to keep the pocket centered as it closes.",
  },
  {
    name: "Shape neck & tail",
    short: "Narrow both lower points with paired inside-reverse folds.",
    instruction:
      "Fold both long points inward along the guide lines. Reverse each crease and raise the points to form the neck and tail.",
    tip: "Keep both points at the same height before shaping the head.",
  },
  {
    name: "Give it flight",
    short: "Reverse the head, lower the wings, and gently open the body.",
    instruction:
      "Form a small inside-reverse fold for the beak. Ease the wings down together, then pull them apart just enough to give the body volume.",
    tip: "Small adjustments are part of the craft—rotate the crane and tune its silhouette.",
  },
];
