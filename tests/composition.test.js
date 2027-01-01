import assert from "node:assert/strict";
import { test } from "node:test";
import { areasOf, COLORS, compose, createSpring, limitsOf, LINES, moveLine, moveSpring, nextColor, ORIGINAL, reachOf, roomOf, SIZE } from "../src/composition.js";

const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);

function assertFits(lines) {
  const areas = areasOf(lines);
  for (const [left, top, right, bottom] of areas) assert.ok(right - left >= 15 && bottom - top >= 15, JSON.stringify(lines));
  const covered = sum(areas.map(([left, top, right, bottom]) => (right - left) * (bottom - top)));
  assert.ok(Math.abs(covered - SIZE * SIZE) < 0.001, "the areas fill the picture without a gap or an overlap");
}

test("the nine areas of 1929 fill the picture", () => assertFits(ORIGINAL.lines));

test("a line stops before it reaches its neighbour, however far it is pulled", () => {
  for (const name of LINES) {
    for (const to of [-5000, 5000]) {
      const lines = moveLine(ORIGINAL.lines, name, to);
      assert.equal(lines[name], limitsOf(name, ORIGINAL.lines)[to < 0 ? 0 : 1]);
      assertFits(lines);
    }
  }
});

test("any order of pulls leaves nine areas", () => {
  let lines = ORIGINAL.lines;
  for (let i = 0; i < 3000; i += 1) {
    lines = moveLine(lines, LINES[Math.floor(Math.random() * 6)], Math.random() * 1000 - 126);
    assertFits(lines);
  }
});

test("the room beside a line is that of the narrowest area there", () => {
  for (const lines of [ORIGINAL.lines, ...Array.from({ length: 200 }, () => compose().lines)]) {
    for (const name of LINES) {
      const [start, end] = name < "d" ? [0, 2] : [1, 3];
      const sizes = (side) => areasOf(lines).filter((area) => area[side] === lines[name]).map((area) => area[end] - area[start]);
      assert.deepEqual(roomOf(name, lines), [Math.min(...sizes(end)), Math.min(...sizes(start))], name);
    }
  }
});

test("pulling a line leaves the composition of 1929 as it is", () => {
  const before = structuredClone(ORIGINAL);
  moveLine(ORIGINAL.lines, "a", 100);
  assert.deepEqual(ORIGINAL, before);
});

test("lines that stop at another line follow it", () => {
  const lines = moveLine(ORIGINAL.lines, "d", 300);
  assert.deepEqual(reachOf("c", lines), [300, SIZE]);
  assert.deepEqual(reachOf("a", lines), [0, SIZE]);
});

test("a new composition keeps the rules: it fits, is mostly white and has each strong colour at most once", () => {
  for (let i = 0; i < 3000; i += 1) {
    const { lines, colors } = compose();
    assertFits(lines);
    for (const name of LINES) {
      const [least, most] = limitsOf(name, lines);
      assert.ok(lines[name] >= least && lines[name] <= most, `${name} can be pulled from where it is`);
    }
    const strong = colors.filter((color) => color !== "white");
    assert.equal(colors.length, 9);
    assert.ok(strong.length === 3 || strong.length === 4);
    assert.equal(new Set(strong).size, strong.length);
  }
});

test("clicking through the colours shows every one and comes back", () => {
  const seen = new Set();
  let color = "red";
  for (let i = 0; i < 5; i += 1) seen.add((color = nextColor(color)));
  assert.equal(seen.size, Object.keys(COLORS).length);
  assert.equal(color, "red");
});

test("a line that is held is where the hand is", () => {
  const spring = createSpring(100);
  spring.held = 50;
  moveSpring(spring, 200, 0.016);
  assert.ok(Math.abs(spring.at + spring.bend - 200) < 0.001);
  assert.ok(spring.at < 200, "its ends are still behind");
});

test("a line that is let go swings and comes to rest at its place", () => {
  const spring = createSpring(100);
  spring.held = 50;
  moveSpring(spring, 200, 0.016);
  spring.held = null;
  let frames = 0;
  while (moveSpring(spring, 200, 0.016)) assert.ok((frames += 1) < 300, "it rests within five seconds");
  assert.deepEqual([spring.at, spring.bend, spring.speed], [200, 0, 0]);
});
