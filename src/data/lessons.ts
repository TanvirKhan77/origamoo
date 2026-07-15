export type LessonShape =
  | "crane"
  | "butterfly"
  | "fox"
  | "lotus"
  | "dragon"
  | "boat"
  | "rabbit"
  | "elephant"
  | "frog"
  | "star"
  | "heart"
  | "penguin";

export type GuideStep = {
  name: string;
  short: string;
  instruction: string;
  tip: string;
  kind: "prepare" | "fold";
  phase: "Foundation" | "Base" | "Structure" | "Shaping" | "Finish";
};

export type Lesson = {
  slug: string;
  title: string;
  japanese: string;
  category: "Animals" | "Flowers" | "Geometric";
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  minutes: number;
  description: string;
  accent: string;
  shape: LessonShape;
  guide: GuideStep[];
};

const phases: GuideStep["phase"][] = ["Foundation", "Base", "Structure", "Shaping", "Finish"];

const guide = (items: [string, string, string, string][]): GuideStep[] =>
  items.flatMap(([name, short, instruction, tip], index) => {
    const phase = phases[Math.min(phases.length - 1, Math.floor((index / items.length) * phases.length))];
    const preparation: GuideStep = {
      name: `Set up: ${name}`,
      short: `Orient the paper and identify the layers needed for ${name.toLowerCase()}.`,
      instruction: `Rotate the 3D model to match your paper. Flatten the completed creases, separate the active layer, and locate the corners or edges involved. Your next action will be: ${short}`,
      tip: "Do not crease yet—use this checkpoint to confirm the layer order, orientation, and symmetry.",
      kind: "prepare",
      phase,
    };
    const fold: GuideStep = { name, short, instruction, tip, kind: "fold", phase };
    return [preparation, fold];
  });

const craneGuide = guide([
  ["Begin with calm", "Place the paper color-side down as a diamond.", "Set a square sheet on the mat with one corner toward you and align the center with the grid.", "A square start keeps every later edge honest."],
  ["Diagonal valley fold", "Bring the bottom corner to the top corner.", "Lift the near corner, meet it precisely with the far corner, and press from the center outward.", "Check both corner tips before sharpening the crease."],
  ["Cross crease", "Open, rotate, and fold the opposite diagonal.", "Unfold the sheet, turn it a quarter rotation, and repeat so the creases cross at the center.", "The crossing point anchors the preliminary base."],
  ["The squash fold", "Open the top flap and press its pocket flat.", "Lift the upper flap, open the pocket, guide its point down, and squash both new edges symmetrically.", "View from the side to keep the pocket centered."],
  ["Shape neck and tail", "Narrow both lower points with reverse folds.", "Fold both long points inward, reverse the creases, and raise them to form the neck and tail.", "Match their height before shaping the head."],
  ["Give it flight", "Reverse the head and lower the wings.", "Form a small inside-reverse fold for the beak, ease the wings down, and open the body gently.", "Rotate the crane and tune its silhouette with small adjustments."],
]);

const butterflyGuide = guide([
  ["Mark both diagonals", "Crease the square corner to corner in both directions.", "Fold and reopen both diagonals so their intersection clearly marks the center.", "Use light pre-creases; the wings need a clean surface."],
  ["Make a waterbomb base", "Collapse the horizontal sides toward the center.", "Add a horizontal valley fold, then bring the side points inward while the top and bottom meet.", "Let the existing diagonal creases guide the collapse."],
  ["Raise the front wings", "Fold the two front corners toward the top point.", "Align each lower front edge with the center line to create a symmetrical kite on the top layer.", "Compare the two wing triangles before creasing."],
  ["Lock the body", "Turn over and lift the bottom point past the top edge.", "Fold the long point upward so its tip extends slightly beyond the top, then wrap that tip over.", "The small wrapped tip keeps the butterfly closed."],
  ["Shape the wing line", "Fold the model in half along its center.", "Bring the wings together, then create a narrow mountain fold through the body.", "Pinch only the body so the wings remain broad."],
  ["Open the swallowtail", "Spread and angle the four wing sections.", "Separate the wings, lower the front pair, and gently reverse the rear corners for swallowtail points.", "Use the 3D view to match the wing angles."],
]);

const lotusGuide = guide([
  ["Build a blintz", "Fold all four corners into the center.", "Mark the center with two light folds, open, then bring every corner exactly to that point.", "Keep the four new edges equal in length."],
  ["Blintz again", "Fold the new corners into the center a second time.", "Rotate the smaller square and repeat the four corner folds to create layered petal material.", "Press the center firmly so the layers do not spring open."],
  ["Prepare the underside", "Turn over and fold each corner inward once more.", "Flip the packet carefully, then bring the four visible corners toward—but not fully into—the center.", "Leave a small gap to make the petals easier to lift."],
  ["Lift the first petals", "Hold the center while turning four rear flaps outward.", "Reach behind each corner, roll the hidden flap over the edge, and bring it upright without tearing.", "Work opposite petals in pairs to balance tension."],
  ["Release the second ring", "Pull the next four hidden flaps outward.", "Repeat the rolling action with the remaining underside layers, keeping the first petals supported.", "A rounded motion is safer than a sharp pull."],
  ["Shape the bloom", "Curve and space the petals into a lotus.", "Open the center slightly, fan the two petal rings, and adjust their height into an even bloom.", "Small asymmetry makes the flower feel natural."],
]);

const foxGuide = guide([
  ["Make a triangle", "Fold the square diagonally with color outside.", "Bring one corner to its opposite and align the two open edges before creasing.", "Choose the diagonal that keeps the desired color visible."],
  ["Create the center line", "Fold the triangle in half and reopen.", "Match the two sharp corners, pinch the midpoint, then reopen to reveal the face center.", "A short reference crease is enough."],
  ["Raise the ears", "Fold both side corners upward at matching angles.", "Bring the left and right points above the top edge to create two long, symmetrical ears.", "Measure the ear tips against the center line."],
  ["Narrow the face", "Fold both outer cheek edges slightly inward.", "Turn the model over and tuck the side edges behind to create a tapered fox muzzle.", "Keep the lower point centered between the ears."],
  ["Form the muzzle", "Reverse a small section of the lower point.", "Fold the nose tip upward, open that crease, and reverse it inside for a short muzzle.", "Make this fold small; the nose should stay angular."],
  ["Set the expression", "Open the ears and sharpen the final planes.", "Spread the ears slightly, flatten the cheeks, and adjust the nose until the face sits evenly.", "A gentle ear tilt gives the fox character."],
]);

const dragonGuide = guide([
  ["Pre-crease the grid", "Mark both diagonals and both center lines.", "Fold corner to corner and edge to edge, reopening after each crease to build an accurate reference grid.", "Advanced models depend on exact early intersections."],
  ["Collapse a bird base", "Bring four corners into a layered diamond.", "Use the diagonal valleys and center mountains to collapse the square into a preliminary base, then narrow it into a bird base.", "Keep every loose point separated as you collapse."],
  ["Split the long points", "Assign two points to wings and two to body lines.", "Open the layered base and identify the points that will become the head, tail, and paired wings.", "A quick 3D orbit prevents folding the wrong layer."],
  ["Narrow the neck", "Use repeated inside-reverse folds on the front point.", "Taper the chosen head point with two narrow folds, then raise it using an inside reverse.", "Make the neck thinner than the tail for a clear silhouette."],
  ["Build the tail", "Reverse and stagger the rear point.", "Raise the tail, then add two alternating reverse folds to create a segmented curve.", "Use smaller segments toward the tip."],
  ["Open the wings", "Spread the side points into broad triangular wings.", "Pull each wing away from the body and squash its root so it holds an upward angle.", "Match the root angle before shaping the tips."],
  ["Shape head and horns", "Reverse the snout and split two tiny horn points.", "Add a short reverse fold for the head, then separate the top layers into a pair of narrow horns.", "Use a blunt tool rather than a fingernail on tiny pockets."],
  ["Sculpt the dragon", "Add wing pleats and pose the body.", "Pleat the wing membranes, curve the tail segments, and spread the legs until the dragon balances.", "Inspect from front, side, and above before the final press."],
]);

const boatGuide = guide([
  ["Fold the sheet in half", "Bring the top edge to the bottom edge.", "Align both corners along the long edge and make a strong horizontal crease.", "A rectangular sheet also works, but start square here."],
  ["Find the center", "Fold left to right, pinch, and reopen.", "Bring the short edges together, mark only the top center, then return to the rectangle.", "The pinch guides the roof folds without leaving extra lines."],
  ["Make the roof", "Fold both upper corners into the center.", "Bring the top corners down so their edges meet along the center reference.", "Keep the two triangles the same size."],
  ["Lock the brim", "Fold the lower flaps upward on both sides.", "Raise the front strip, turn over, raise the back strip, and tuck the small corner tabs around.", "Sharpen the brim because it becomes the hull edge."],
  ["Open into a diamond", "Pull the hat open and flatten opposite corners.", "Insert your fingers into the bottom, bring the side corners together, and press into a square diamond.", "Make sure the open edges point downward."],
  ["Pull out the boat", "Raise the lower points, reopen, and pull the sides apart.", "Fold both lower points upward, open the new diamond, then pull its top corners outward until the hull appears.", "Flatten the base slightly so the boat can stand."],
]);

const rabbitGuide = guide([
  ["Start a kite", "Fold two adjacent edges into a diagonal center line.", "Mark one diagonal, reopen, and bring both neighboring edges inward to form a long kite.", "Leave the narrow point perfectly centered."],
  ["Narrow the ears", "Fold the long sides inward once more.", "Bring both outer edges closer to the center so the top half becomes two slender ear layers.", "Keep enough width at the base for the head."],
  ["Separate the ear layers", "Split and reverse the two long points.", "Open the top point, divide its layers, and reverse them outward into paired ears.", "Match the ear length before setting their angle."],
  ["Shape the face", "Fold the lower point up and tuck its tip.", "Raise the broad lower point to form the muzzle, then reverse a small tip underneath.", "A shorter muzzle makes the rabbit look younger."],
  ["Round the cheeks", "Tuck the side corners behind the face.", "Fold both cheek points backward using soft diagonal creases to reduce the angular outline.", "Do not over-flatten the center of the face."],
  ["Pose the ears", "Open each ear and add a shallow center fold.", "Spread the ear pockets, pinch their bases, and angle one slightly lower for a lively pose.", "Use the front view to keep the face balanced."],
]);

const elephantGuide = guide([
  ["Mark the diagonals", "Crease both diagonals and reopen the square.", "Match all four corners in pairs so the exact center is visible.", "Light pre-creases keep the large ears clean."],
  ["Build a fish base", "Collapse two opposite corners into a long diamond.", "Bring the side corners toward the center while lifting the top layer into a narrow kite.", "The longest point will become the trunk."],
  ["Open the ears", "Squash the two side flaps into broad triangles.", "Lift each side pocket and press it outward, using the center line to match their size.", "Elephant ears should remain wider than the head."],
  ["Lower the trunk", "Reverse the long front point downward.", "Create a diagonal crease at the face, open it, and inside-reverse the point toward the floor.", "Check the trunk angle from the side."],
  ["Curl the trunk", "Add a second reverse fold near the tip.", "Bend the lower trunk forward with a small outside reverse, then narrow its final point.", "Two modest bends look smoother than one sharp hook."],
  ["Set the stance", "Flatten the head and angle the ears.", "Open the ears slightly, press the head planes, and adjust the lower body until the elephant balances.", "Keep the trunk just above the ground plane."],
]);

const frogGuide = guide([
  ["Form a waterbomb base", "Pre-crease and collapse the square into a triangle.", "Mark both diagonals and a horizontal center, then bring the side points inward.", "Keep the open layers facing you."],
  ["Create front legs", "Fold the top-layer corners outward.", "Bring the left and right points up, then fold them outward again to form paired front legs.", "Match the leg angles for a straight jump."],
  ["Narrow the body", "Fold both side edges toward the center.", "Turn over and bring the broad side edges inward without trapping the front legs.", "Leave a slim center gap rather than overlapping."],
  ["Make rear legs", "Fold the lower section upward, then back down.", "Create a wide accordion fold across the lower body to build the spring-loaded hind legs.", "The return fold should be slightly shallower."],
  ["Shape the head", "Fold the top corners into small eye points.", "Turn the tiny upper corners outward and flatten the face edge beneath them.", "Small eye folds are enough to suggest the frog."],
  ["Set the jump", "Compress the rear pleat and release the frog.", "Press the back firmly, refine the four feet, and tilt the body slightly upward.", "On real paper, pressing the rear edge makes the frog hop."],
]);

const starGuide = guide([
  ["Create five references", "Mark the center and a shallow pentagonal rhythm.", "Fold the square in half both ways, then use the center to place five evenly spaced directional creases.", "Equal spacing matters more than deep creases."],
  ["Collapse the first point", "Pinch one radial crease into a sharp mountain.", "Bring the neighboring valleys together so the first star arm rises from the center.", "Hold the center while shaping each arm."],
  ["Repeat around the center", "Form four more matching radial points.", "Rotate the model and repeat the mountain-and-valley collapse until five points surround the center.", "Work in one direction to keep layer order consistent."],
  ["Lock the center", "Tuck each inner flap beneath the next.", "Open one center pocket at a time and slide the neighboring flap underneath to lock the spiral.", "Do not force the last tuck; loosen the first one slightly."],
  ["Narrow the tips", "Fold both edges of every arm toward its center.", "Refine the ten outer edges with small tapered folds so each point becomes crisp.", "Compare opposite points as you work."],
  ["Add dimension", "Raise alternating creases around the center.", "Pinch the five ridges upward and press the valleys down to turn the flat star into a shallow 3D form.", "A low profile keeps the lock secure."],
]);

const heartGuide = guide([
  ["Mark the center", "Fold the square in half vertically and horizontally.", "Match opposite edges, crease lightly, and reopen so the center cross is visible.", "These references keep both lobes symmetrical."],
  ["Raise the lower edge", "Fold the bottom edge to the horizontal center.", "Bring the lower edge upward and press the full width firmly.", "Keep the colored side facing outward."],
  ["Build the point", "Fold both lower corners up to the vertical center.", "Bring the two bottom corners together at the center line to create the heart's lower point.", "The diagonal edges should mirror one another."],
  ["Turn and raise", "Flip over and fold the top section downward.", "Bring the top edge toward the center, opening the two small pockets as the layer settles.", "Flatten each pocket into a neat triangle."],
  ["Round the lobes", "Fold the top and side corners inward.", "Tuck four small corners behind the model to soften the two upper lobes.", "Use smaller tucks on the center corners."],
  ["Open the heart", "Adjust the center notch and lower point.", "Deepen the notch between the lobes, sharpen the bottom point, and give the front a slight curve.", "A gentle curve catches light like folded card."],
]);

const penguinGuide = guide([
  ["Fold a diagonal", "Make a triangle with the dark side outside.", "Bring one corner to its opposite and align the two open edges.", "Choose the diagonal that places the paper grain vertically."],
  ["Create the belly", "Fold one front layer back to reveal the reverse color.", "Take the top triangle layer and fold it toward the long edge, leaving a white central belly.", "Keep an even dark border on both sides."],
  ["Narrow the body", "Fold the side corners behind the center.", "Turn over and bring both outer corners inward so the body becomes a tall tapered kite.", "The base should stay broad enough to stand."],
  ["Form the head", "Reverse the upper point forward.", "Open the top crease and inside-reverse the point to make a compact head above the body.", "Keep the head slightly forward of the belly."],
  ["Add the beak", "Reverse a tiny section of the head point.", "Make a short outside reverse at the front of the head, then press it into a narrow beak.", "A tiny beak reads more clearly than a long one."],
  ["Set feet and wings", "Open the lower corners and angle the side flaps.", "Spread the base into two feet, pull the side layers slightly outward as wings, and balance the penguin upright.", "A small backward lean helps it stand."],
]);

export const lessons: Lesson[] = [
  { slug: "crane", title: "Peace Crane", japanese: "Orizuru", category: "Animals", difficulty: "Beginner", minutes: 15, description: "The timeless Japanese crane, built from a square through essential bird-base folds.", accent: "#b21e2b", shape: "crane", guide: craneGuide },
  { slug: "swallowtail", title: "Swallowtail", japanese: "Ageha", category: "Animals", difficulty: "Intermediate", minutes: 30, description: "A poised butterfly that teaches symmetry, reverse folds, and delicate shaping.", accent: "#b36a75", shape: "butterfly", guide: butterflyGuide },
  { slug: "lotus", title: "Quiet Lotus", japanese: "Hasu", category: "Flowers", difficulty: "Intermediate", minutes: 35, description: "Layer soft, repeating petals into a sculptural bloom with a calm rhythm.", accent: "#cf8f8a", shape: "lotus", guide: lotusGuide },
  { slug: "fox", title: "Kitsune Fox", japanese: "Kitsune", category: "Animals", difficulty: "Beginner", minutes: 18, description: "A playful angular fox for learning clean corners and paired ear folds.", accent: "#c26c3b", shape: "fox", guide: foxGuide },
  { slug: "dragon", title: "Ryu Dragon", japanese: "Ryū", category: "Animals", difficulty: "Advanced", minutes: 90, description: "A multi-stage dragon study for confident folders ready to test precision.", accent: "#31342f", shape: "dragon", guide: dragonGuide },
  { slug: "boat", title: "Harbor Boat", japanese: "Fune", category: "Geometric", difficulty: "Beginner", minutes: 10, description: "A friendly first project that turns mirrored folds into a sturdy vessel.", accent: "#334f5c", shape: "boat", guide: boatGuide },
  { slug: "rabbit", title: "Moon Rabbit", japanese: "Usagi", category: "Animals", difficulty: "Intermediate", minutes: 24, description: "Long expressive ears and a compact face built from a precise kite base.", accent: "#9b6d82", shape: "rabbit", guide: rabbitGuide },
  { slug: "elephant", title: "Gentle Elephant", japanese: "Zō", category: "Animals", difficulty: "Intermediate", minutes: 28, description: "Broad squash-fold ears and a curved reverse-fold trunk with real character.", accent: "#657783", shape: "elephant", guide: elephantGuide },
  { slug: "frog", title: "Jumping Frog", japanese: "Kaeru", category: "Animals", difficulty: "Beginner", minutes: 16, description: "A springy traditional frog powered by a carefully folded rear pleat.", accent: "#6f8b50", shape: "frog", guide: frogGuide },
  { slug: "star", title: "Five-Point Star", japanese: "Hoshi", category: "Geometric", difficulty: "Intermediate", minutes: 25, description: "A locked radial star with crisp points and a gently raised center.", accent: "#b88624", shape: "star", guide: starGuide },
  { slug: "heart", title: "Paper Heart", japanese: "Kokoro", category: "Geometric", difficulty: "Beginner", minutes: 12, description: "A warm, symmetrical keepsake with softened lobes and a sharp lower point.", accent: "#c94957", shape: "heart", guide: heartGuide },
  { slug: "penguin", title: "Standing Penguin", japanese: "Pengin", category: "Animals", difficulty: "Beginner", minutes: 17, description: "A two-tone standing bird with a bright belly, tiny beak, and stable feet.", accent: "#34414a", shape: "penguin", guide: penguinGuide },
];

export const craneSteps = craneGuide;

export function getLesson(slug: string) {
  return lessons.find((lesson) => lesson.slug === slug);
}
