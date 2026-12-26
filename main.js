// main.js: THE THREE MODES AND THE CLOCK
//
//   Play:     your keys pick the action
//   Train:    trainer.js plays as fast as it can, and learns
//   Watch AI: the trained network picks the action

const BOARD_SIZE = 20;
const game = new SnakeGame(BOARD_SIZE); // the game for Play and Watch AI
const trainer = new Trainer(BOARD_SIZE); // has its own separate game
const renderer = new Renderer($("board"));
const networkView = new NetworkView($("net"));

let mode = "play";   // "play", "train" or "watch"
let state = "ready"; // "ready", "running", "paused" or "over"
let timer = null;
let stepMs = 100;    // time between steps: 100 ms = 0.1 seconds
let waiting = [];    // turns pressed but not used yet
let lastAction = ACTION.HOLD;
let hungrySteps = 0;
let best = load("snake-best", 0);

// ---------- Play and Watch AI: one step per tick ----------

function tick() {
  // THE ONLY DIFFERENCE between you and the network is this choice.
  if (mode === "watch") {
    lastAction = bestAction(trainer.player, getInputs(game));
  } else {
    lastAction = waiting.length > 0 ? waiting.shift() : ACTION.HOLD;
  }

  const result = game.step(lastAction);
  hungrySteps = result.ate ? 0 : hungrySteps + 1;

  if (mode === "play" && game.score > best) {
    best = game.score;
    save("snake-best", best);
  }

  const circling = mode === "watch" && hungrySteps > hungerLimit(game);
  if (game.over || circling) setState("over");
  refresh();
}

function newGame() {
  game.reset();
  waiting = [];
  hungrySteps = 0;
  lastAction = ACTION.HOLD;
}

// ---------- Train: as slow or as fast as you like ----------

// Training moves per second: 10, 50 (Turbo), 500, or "max" for no limit.
// The speed changes only how long you wait, not what the network learns.
let trainRate = 50;

let chartHover = null; // the chart point under the mouse, or null
let movesOwed = 0;     // moves that are due but not made yet
let lastFrame = 0;
let lastShown = 0;
let lastBest = -1;

// The browser calls this about 60 times a second while training runs.
function trainFrame() {
  if (mode !== "train" || state !== "running") return;
  const now = performance.now();

  // How many moves are due since the last frame? (At most 0.1 seconds' worth,
  // so it does not race to catch up after the tab was hidden.)
  if (trainRate === "max") {
    movesOwed = Infinity;
  } else {
    movesOwed += (Math.min(100, now - lastFrame) / 1000) * trainRate;
  }
  lastFrame = now;

  // Make them, but stop after 12 milliseconds so the page stays responsive.
  let moved = false;
  while (movesOwed >= 1 && performance.now() < now + 12) {
    trainer.trainOneMove();
    movesOwed--;
    moved = true;
  }

  // Save each time the network reaches a new best.
  if (trainer.bestAverage > lastBest) saveBrain();

  // Up to Turbo, show every move. Above that it would only be a blur, so show
  // a snapshot now and then, which also leaves more time for training.
  const showEvery = trainRate === "max" ? 400 : trainRate > 50 ? 100 : 0;
  if (moved && now - lastShown >= showEvery) {
    lastShown = now;
    refresh();
  }
  requestAnimationFrame(trainFrame);
}

function setTrainRate(rate) {
  trainRate = rate;
  movesOwed = 0;
  save("snake-train-rate", rate);
  for (const button of document.querySelectorAll("[data-rate]")) {
    button.setAttribute("aria-pressed", String(button.dataset.rate === String(rate)));
  }
}

function saveBrain() {
  if (trainer.bestAverage < 0) return; // nothing worth saving yet
  lastBest = trainer.bestAverage;
  save("snake-brain", trainer.exportProgress());
}

function loadBrain() {
  const saved = load("snake-brain", null);
  if (saved === null) return;
  try {
    trainer.importProgress(saved);
    lastBest = trainer.bestAverage;
  } catch {
    trainer.startOver(); // for example, you changed the network's size
  }
}

// ---------- Showing everything ----------

function refresh() {
  if (mode === "train") {
    renderer.draw(trainer.game);
    showStats([
      ["Average", trainer.average.toFixed(1)],
      ["Record", trainer.record],
      ["Games", trainer.games],
      ["Random", `${Number((trainer.exploration * 100).toFixed(1))}%`],
    ]);
    drawChart(trainer.history, chartHover);
    networkView.drawWeights(trainer.network);
  } else {
    renderer.draw(game);
    showStats([
      ["Score", game.score],
      [mode === "play" ? "Your best" : "AI record", mode === "play" ? best : Math.max(trainer.record, game.score)],
      ["Steps", game.steps],
      ["Action", ["Left", "Hold", "Right"][lastAction]],
    ]);
    if (mode === "play") showThinking(trainer.player, game);
    else networkView.drawSignal(trainer.player, getInputs(game));
  }
  $("trained").textContent = trainer.bestAverage < 0
    ? "Not trained yet, so its scores are only random guesses."
    : `Trained for ${trainer.games} games. Best average: ${trainer.bestAverage.toFixed(1)} apples.`;
}

// ---------- Modes and states ----------

const HELP = {
  play: "Left and right arrows turn the snake from its own point of view. Space pauses.",
  train: "Average covers the last 100 games. The best network is saved in this browser. Keep this tab visible while it trains.",
  watch: "The best trained network is choosing every move. Space pauses.",
};
const NET_HELP = {
  play: "",
  train: "Lines are weights, and get stronger as it learns. Yellow raises a neuron, blue lowers it. Point at a middle neuron to see only its lines.",
  watch: "Lines are signals flowing right now. Yellow raises a neuron, blue lowers it. Dim neurons are silent, and the highest score wins. Point at a middle neuron to see only its lines.",
};
const START = { play: "Play", train: "Train", watch: "Watch" };

function setMode(next) {
  if (mode === "train") saveBrain();
  mode = next;
  document.body.dataset.mode = mode; // style.css shows and hides panels with this
  for (const button of document.querySelectorAll("[data-tab]")) {
    button.setAttribute("aria-pressed", String(button.dataset.tab === mode));
  }
  $("help").textContent = HELP[mode];
  $("net-help").textContent = NET_HELP[mode];
  networkView.selected = null;
  cancelErase();
  newGame();
  setState("ready");
  refresh();
}

function setState(next) {
  state = next;
  clearInterval(timer);
  clearTimeout(timer);

  if (state === "running") {
    if (mode === "train") {
      lastFrame = performance.now();
      movesOwed = 0;
      requestAnimationFrame(trainFrame);
    }
    if (mode !== "train") timer = setInterval(tick, stepMs);
  }
  if (state === "over" && mode === "watch") timer = setTimeout(startOrPause, 1500);

  $("overlay").hidden = state === "running";

  if (state === "ready") {
    const untrained = mode === "watch" && trainer.bestAverage < 0;
    $("message").textContent = untrained ? "Not trained yet. Expect chaos." : "Ready?";
    $("start").textContent = START[mode];
  }
  if (state === "paused") {
    $("message").textContent = mode === "train" ? "Training paused" : "Paused";
    $("start").textContent = "Resume";
  }
  if (state === "over") {
    $("message").textContent =
      game.won ? "Perfect game!" :
      game.over ? `Game over. ${game.score} eaten.` : `Going in circles. ${game.score} eaten.`;
    $("start").textContent = mode === "watch" ? "Next game" : "Play again";
  }
  // The button beside the speeds always says what pressing it will do.
  $("pause").textContent = state === "running" ? "Pause" : $("start").textContent;
}

function startOrPause() {
  if (state === "running") {
    if (mode === "train") saveBrain();
    setState("paused");
  } else {
    if (state === "over") newGame();
    setState("running");
  }
  refresh();
}

// ---------- Controls ----------

function turn(action) {
  // Remember up to 2 turns, so a quick left-left makes a clean U-turn
  // even when both presses land between two steps.
  if (mode === "play" && state === "running" && waiting.length < 2) waiting.push(action);
}

document.addEventListener("keydown", (event) => {
  const isTurn = event.key === "ArrowLeft" || event.key === "ArrowRight";
  // Leave Space alone when another button has the focus, so it can press it.
  const onOtherButton = event.target.closest("button") && event.target.id !== "start";
  const isSpace = event.key === " " && !onOtherButton;
  if (!isTurn && !isSpace) return;

  event.preventDefault();    // stop the page from scrolling
  if (event.repeat) return;  // holding a key down counts as one press

  if (event.key === "ArrowLeft") turn(ACTION.LEFT);
  if (event.key === "ArrowRight") turn(ACTION.RIGHT);
  if (isSpace) startOrPause();
});

// After a mouse click, take the focus off the button, so Space controls the game.
function onClick(button, action) {
  button.addEventListener("click", (event) => {
    action();
    if (event.detail > 0) button.blur();
  });
}

onClick($("start"), startOrPause);
onClick($("pause"), startOrPause);
$("turn-left").addEventListener("pointerdown", () => turn(ACTION.LEFT));
$("turn-right").addEventListener("pointerdown", () => turn(ACTION.RIGHT));

for (const button of document.querySelectorAll("[data-tab]")) {
  onClick(button, () => setMode(button.dataset.tab));
}
for (const button of document.querySelectorAll("[data-ms]")) {
  onClick(button, () => setSpeed(Number(button.dataset.ms)));
}

for (const button of document.querySelectorAll("[data-rate]")) {
  const rate = button.dataset.rate;
  onClick(button, () => setTrainRate(rate === "max" ? "max" : Number(rate)));
}

function setSpeed(ms) {
  stepMs = ms;
  save("snake-speed", ms);
  for (const button of document.querySelectorAll("[data-ms]")) {
    button.setAttribute("aria-pressed", String(Number(button.dataset.ms) === ms));
  }
  if (state === "running" && mode !== "train") setState("running"); // restart the clock
}

// Erasing the network takes two presses, so it cannot happen by accident.
let eraseArmed = false;
function cancelErase() {
  eraseArmed = false;
  $("erase").textContent = "Erase and start over";
}
onClick($("erase"), () => {
  if (!eraseArmed) {
    eraseArmed = true;
    $("erase").textContent = "Press again to erase";
    return;
  }
  cancelErase();
  trainer.startOver();
  chartHover = null;
  lastBest = -1;
  save("snake-brain", null);
  setState("ready");
  refresh();
});

$("chart").addEventListener("pointermove", (event) => {
  chartHover = pointUnderMouse(event, trainer.history);
  drawChart(trainer.history, chartHover);
});
$("chart").addEventListener("pointerleave", () => {
  chartHover = null;
  drawChart(trainer.history);
});

// Point at (or tap) a hidden neuron to see only its connections.
for (const name of ["pointermove", "pointerdown"]) {
  $("net").addEventListener(name, (event) => {
    networkView.selectAt(event, trainer.network);
    refresh();
  });
}
$("net").addEventListener("pointerleave", (event) => {
  if (event.pointerType === "touch") return; // after a tap, keep it selected
  networkView.selected = null;
  refresh();
});

// Pause your game if you switch to another tab or window.
window.addEventListener("blur", () => {
  if (mode === "play" && state === "running") startOrPause();
});

// ---------- Local storage ----------
// Can be blocked in some browsers, so a failure must not break the game.

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Not saved. Everything still works until you close the page.
  }
}

// ---------- Begin ----------

loadBrain();
setSpeed(load("snake-speed", 100));
setTrainRate(load("snake-train-rate", 50));
setMode("play");
const resizeWatcher = new ResizeObserver(refresh); // redraw when sizes change
resizeWatcher.observe($("board"));
resizeWatcher.observe($("chart"));
resizeWatcher.observe($("net"));
