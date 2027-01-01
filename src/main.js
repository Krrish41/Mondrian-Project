import { areasOf, COLORS, compose, createSpring, isUpright, limitsOf, LINES, moveLine, moveSpring, nextColor, ORIGINAL, reachOf, roomOf, SIZE } from "./composition.js";
import { createPicture } from "./picture.js";

const container = document.querySelector(".container");
const areaButtons = [...document.querySelectorAll(".area")];
const lineHandles = [...document.querySelectorAll(".line")];
const message = document.querySelector("[role=status]");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

let lines = { ...ORIGINAL.lines };
let colors = [...ORIGINAL.colors];
let scene = null;

function update() {
  areasOf(lines).forEach(([left, top, right, bottom], i) => {
    const { style } = areaButtons[i];
    for (const [name, value] of [["--l", left], ["--t", top], ["--r", right], ["--b", bottom], ["--paint", COLORS[colors[i]]]]) style.setProperty(name, value);
    areaButtons[i].ariaLabel = `Area ${i + 1} of 9, ${colors[i]}. Press to repaint it`;
  });
  LINES.forEach((name, i) => {
    const [from, to] = reachOf(name, lines);
    const [before, after] = roomOf(name, lines);
    const [least, most] = limitsOf(name, lines);
    const handle = lineHandles[i];
    handle.style.setProperty("--at", lines[name]);
    handle.style.setProperty("--from", from);
    handle.style.setProperty("--to", to);
    handle.style.setProperty("--before", before);
    handle.style.setProperty("--after", after);
    handle.ariaValueMin = String(Math.round((least / SIZE) * 100));
    handle.ariaValueMax = String(Math.round((most / SIZE) * 100));
    handle.ariaValueNow = String(Math.round((lines[name] / SIZE) * 100));
  });
  scene?.wake();
}

function repaint(index, color, x, y, wait = 0) {
  if (colors[index] === color) return;
  scene?.repaint(index, COLORS[color], x, y, wait);
  colors[index] = color;
}

function show(picture) {
  const areas = areasOf(lines);
  lines = { ...picture.lines };
  picture.colors.forEach((color, i) => {
    const [left, top, right, bottom] = areas[i];
    repaint(i, color, left + (right - left) * 0.2, top + (bottom - top) * 0.2, i * 0.05);
  });
  update();
}

// Pulls a line with the mouse or a finger
lineHandles.forEach((handle, i) => {
  const name = LINES[i];
  const read = (event) => {
    const box = container.getBoundingClientRect();
    const place = [((event.clientX - box.left) / box.width) * SIZE, ((event.clientY - box.top) / box.height) * SIZE];
    return isUpright(name) ? { across: place[0], along: place[1] } : { across: place[1], along: place[0] };
  };
  let offset = null;

  handle.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    handle.setPointerCapture(event.pointerId);
    offset = lines[name] - read(event).across;
    scene?.hold(i, read(event).along);
  });
  handle.addEventListener("pointermove", (event) => {
    if (offset === null) return;
    const { across, along } = read(event);
    lines = moveLine(lines, name, across + offset);
    scene?.hold(i, along);
    update();
  });
  for (const end of ["pointerup", "pointercancel"]) {
    handle.addEventListener(end, () => {
      offset = null;
      scene?.hold(i, null);
    });
  }

  handle.addEventListener("keydown", (event) => {
    const [less, more] = isUpright(name) ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
    if (event.key !== less && event.key !== more) return;
    event.preventDefault();
    lines = moveLine(lines, name, lines[name] + (event.key === more ? 1 : -1) * (event.shiftKey ? 48 : 12));
    update();
  });
});

areaButtons.forEach((button, i) => {
  button.addEventListener("click", (event) => {
    const box = container.getBoundingClientRect();
    const [left, top, right, bottom] = areasOf(lines)[i];
    const isPointer = event.detail > 0;
    const x = isPointer ? ((event.clientX - box.left) / box.width) * SIZE : (left + right) / 2;
    const y = isPointer ? ((event.clientY - box.top) / box.height) * SIZE : (top + bottom) / 2;
    repaint(i, nextColor(colors[i]), x, y);
    update();
    message.textContent = `Area ${i + 1} is ${colors[i]} now`;
  });
});

document.querySelector("#new").addEventListener("click", () => {
  show(compose());
  message.textContent = "A new composition";
});
document.querySelector("#back").addEventListener("click", () => {
  show(ORIGINAL);
  message.textContent = "The composition of 1929 is back";
});

async function createScene() {
  const canvas = document.querySelector("#picture");
  const picture = await createPicture(canvas);
  const springs = LINES.map((name) => createSpring(lines[name]));
  const holds = LINES.map(() => SIZE / 2);
  const paint = colors.map((color) => toNumbers(COLORS[color]));
  const under = paint.map((color) => [...color]);
  const isStill = reducedMotion.matches;
  const lineDone = LINES.map(() => (isStill ? 1 : 0));
  // Where the brush comes down, how much is painted, and whether there is paint below
  const strokes = areasOf(lines).map(([left, top], i) => ({
    done: isStill ? 1 : 0, wait: 0.55 + [0, 0.35, 0.7, 0.5, 1.05, 1.2, 1.1, 1.3, 1.4][i], x: left + 25, y: top + 25, hasUnder: 0,
  }));
  const lamp = { x: 60, y: -40, toX: 60, toY: -40 };
  let box = [0, 0, 1];
  let shape = "";
  let clock = 0;
  let before = 0;
  let frame = 0;

  function measure() {
    const { left, top, width } = container.getBoundingClientRect();
    box = [left, top, width];
    const now = `${innerWidth} ${innerHeight}`;
    if (now !== shape) {
      shape = now;
      picture.resize(innerWidth, innerHeight, Math.min(1.5, devicePixelRatio));
    }
  }

  function view() {
    const now = Object.fromEntries(LINES.map((name, i) => [name, springs[i].at]));
    return {
      box,
      lines: springs.flatMap((spring, i) => [spring.at, spring.bend, holds[i], lineDone[i]]),
      paint: paint.flat(),
      under: under.flat(),
      strokes: strokes.flatMap((stroke) => [stroke.done, stroke.x, stroke.y, stroke.hasUnder]),
      areas: areasOf(now).flat(),
      lamp: [lamp.x, lamp.y, 330],
    };
  }

  function move(seconds) {
    clock += seconds;
    let isMoving = false;
    springs.forEach((spring, i) => {
      if (reducedMotion.matches) Object.assign(spring, { at: lines[LINES[i]], speed: 0, bend: 0, bendSpeed: 0 });
      else if (moveSpring(spring, lines[LINES[i]], seconds)) isMoving = true;
      if (lineDone[i] < 1) {
        const start = [0.1, 0.75, 0.45, 0.25, 0.7, 0.6][i];
        lineDone[i] = ease(Math.min(1, Math.max(0, (clock - start) / 0.6)));
        isMoving = true;
      }
    });
    strokes.forEach((stroke, i) => {
      if (stroke.done >= 1) return;
      isMoving = true;
      stroke.wait -= seconds;
      if (stroke.wait > 0) return;
      const [left, top, right, bottom] = areasOf(lines)[i];
      const length = 0.45 + Math.sqrt((right - left) * (bottom - top)) / 330;
      stroke.done = Math.min(1, stroke.done + seconds / length);
    });
    const part = 1 - Math.exp(-7 * seconds);
    lamp.x += (lamp.toX - lamp.x) * part;
    lamp.y += (lamp.toY - lamp.y) * part;
    return isMoving || Math.abs(lamp.toX - lamp.x) + Math.abs(lamp.toY - lamp.y) > 0.5;
  }

  function drawFrame(time) {
    frame = 0;
    const seconds = Math.min(0.05, before ? (time - before) / 1000 : 0.016);
    before = time;
    measure();
    const isMoving = move(seconds);
    picture.draw(view());
    if (isMoving) wake();
    else before = 0;
  }

  // Draws only as long as something moves.
  function wake() {
    if (!frame) frame = requestAnimationFrame(drawFrame);
  }

  measure();
  if (picture.isTooSlow(view())) throw new Error("this computer draws it too slowly");
  document.documentElement.classList.replace("sketched", "drawn");
  addEventListener("resize", wake);
  addEventListener("scroll", wake, { passive: true });
  addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || reducedMotion.matches) return;
    lamp.toX = ((event.clientX - box[0]) / box[2]) * SIZE;
    lamp.toY = ((event.clientY - box[1]) / box[2]) * SIZE;
    wake();
  });
  canvas.addEventListener("webglcontextlost", () => {
    document.documentElement.classList.remove("drawn");
    canvas.remove();
    scene = null;
  });
  wake();

  return {
    wake,
    hold(index, along) {
      springs[index].held = along;
      if (along !== null) holds[index] = along;
      wake();
    },
    repaint(index, color, x, y, wait) {
      const stroke = strokes[index];
      if (stroke.done > 0.35 || stroke.hasUnder) under[index] = paint[index];
      paint[index] = toNumbers(color);
      Object.assign(stroke, { x, y, wait, hasUnder: stroke.done > 0.35 || stroke.hasUnder ? 1 : 0, done: reducedMotion.matches ? 1 : 0 });
      wake();
    },
  };
}

function toNumbers(hex) {
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
}

function ease(t) {
  return t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
}

update();
try {
  scene = await createScene();
} catch (error) {
  // The areas and lines of the page itself stay, and everything can be pulled and repainted.
  document.documentElement.classList.remove("sketched");
  document.querySelector("#picture").remove();
  console.info("Mondrian Project without oil paint:", error.message);
}
