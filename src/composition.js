// The composition as numbers: six lines, nine areas between them, and how far a line may go.
// All lengths are shares of 748, the width in pixels that the picture was first drawn with.

export const SIZE = 748;
const GAP = 24;

// a, b and c stand upright, d, e and f lie. The order is the one in the page and in the shader.
export const LINES = ["a", "b", "c", "d", "e", "f"];
export const isUpright = (name) => name < "d";

export const COLORS = {
  red: "#e02d20",
  blue: "#07468f",
  yellow: "#f7cc1b",
  black: "#25272b",
  white: "#f0f0ea",
};

export const ORIGINAL = {
  lines: { a: 324.5, b: 531.5, c: 693.5, d: 418.5, e: 552.5, f: 721.5 },
  colors: ["red", "white", "white", "white", "blue", "white", "white", "yellow", "black"],
};

// Left, top, right and bottom of the nine areas
export function areasOf({ a, b, c, d, e, f }) {
  return [
    [0, 0, a, d],
    [a, 0, SIZE, d],
    [0, d, a, f],
    [a, d, c, f],
    [c, d, SIZE, e],
    [c, e, SIZE, SIZE],
    [0, f, a, SIZE],
    [a, f, b, SIZE],
    [b, f, c, SIZE],
  ];
}

// Where a line begins and ends: some stop at another line.
export function reachOf(name, { c, d, f }) {
  return { a: [0, SIZE], b: [f, SIZE], c: [d, SIZE], d: [0, SIZE], e: [c, SIZE], f: [0, c] }[name];
}

// How much room the narrowest areas on both sides of a line have
export function roomOf(name, { a, b, c, d, e, f }) {
  return {
    a: [a, b - a],
    b: [b - a, c - b],
    c: [c - b, SIZE - c],
    d: [d, Math.min(e, f) - d],
    e: [e - d, SIZE - e],
    f: [f - d, SIZE - f],
  }[name];
}

export function limitsOf(name, { a, b, c, d, e, f }) {
  return {
    a: [GAP, b - GAP],
    b: [a + GAP, c - GAP],
    c: [b + GAP, SIZE - GAP],
    d: [GAP, Math.min(e, f) - GAP],
    e: [d + GAP, SIZE - GAP],
    f: [d + GAP, SIZE - 16],
  }[name];
}

export function moveLine(lines, name, to) {
  const [least, most] = limitsOf(name, lines);
  return { ...lines, [name]: Math.min(most, Math.max(least, to)) };
}

// A new picture after the same rules: a lot of white, and each strong colour at most once.
export function compose(random = Math.random) {
  const between = (least, most) => least + random() * (most - least);
  const a = between(90, 400);
  const c = between(a + 170, 705);
  const b = between(a + 60, c - 60);
  const d = between(130, 520);
  const lines = { a, b, c, d, e: between(d + 70, 700), f: between(d + 90, 725) };
  const colors = Array(9).fill("white");
  const free = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const strong = ["red", "blue", "yellow", "black"].slice(0, random() < 0.25 ? 3 : 4);
  for (const color of strong) {
    const [index] = free.splice(Math.floor(random() * free.length), 1);
    colors[index] = color;
  }
  return { lines, colors };
}

export function nextColor(color) {
  const names = Object.keys(COLORS);
  return names[(names.indexOf(color) + 1) % names.length];
}

// The ends of a line follow slowly, and where it is held it follows at once. After that it swings back like a rubber band.
export function createSpring(at) {
  return { at, speed: 0, bend: 0, bendSpeed: 0, held: null };
}

export function moveSpring(spring, target, seconds) {
  const isHeld = spring.held !== null;
  const steps = Math.max(1, Math.ceil(seconds / 0.008));
  const time = seconds / steps;
  for (let i = 0; i < steps; i += 1) {
    const before = spring.at;
    spring.speed += ((target - spring.at) * 190 - spring.speed * 24) * time;
    spring.at += spring.speed * time;
    if (isHeld) {
      spring.bend = target - spring.at;
      spring.bendSpeed = 0;
    } else {
      // The held place stays where it was while the ends come nearer.
      spring.bend -= (spring.at - before) * (Math.abs(spring.bend) > 1 ? 0.6 : 0);
      spring.bendSpeed += (-spring.bend * 1500 - spring.bendSpeed * 13) * time;
      spring.bend += spring.bendSpeed * time;
    }
  }
  const isStill = Math.abs(target - spring.at) < 0.05 && Math.abs(spring.speed) < 0.5 && Math.abs(spring.bend) < 0.05 && Math.abs(spring.bendSpeed) < 1;
  if (isStill) Object.assign(spring, { at: target, speed: 0, bend: 0, bendSpeed: 0 });
  return !isStill;
}
