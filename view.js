// view.js: THE PANELS AROUND THE BOARD
//
// Shows the numbers, what the network sees, and the training chart.
// Like render.js, it only reads. It never changes the game or the network.

const $ = (id) => document.getElementById(id);

// Four label + value pairs, for example showStats([["Score", 3], ...]).
function showStats(pairs) {
  pairs.forEach(([label, value], n) => {
    $(`label-${n}`).textContent = label;
    $(`value-${n}`).textContent = value;
  });
}

// ---------- What the network sees ----------

$("inputs").innerHTML = INPUTS.map(([name]) => `<li>${name}<b>0</b></li>`).join("");
$("outputs").innerHTML = ["Left", "Hold", "Right"]
  .map((name) => `<li><span>${name}</span><i><u></u></i><b>0</b></li>`)
  .join("");

function showThinking(network, game) {
  const inputs = getInputs(game);
  const scores = network.predict(inputs);
  const pick = scores.indexOf(Math.max(...scores));
  const biggest = Math.max(10, ...scores.map(Math.abs)); // the length of a full bar

  [...$("inputs").children].forEach((item, n) => {
    item.classList.toggle("on", inputs[n] === 1);
    item.querySelector("b").textContent = inputs[n];
  });
  [...$("outputs").children].forEach((item, n) => {
    item.classList.toggle("on", n === pick);
    item.classList.toggle("negative", scores[n] < 0);
    item.querySelector("u").style.width = `${(Math.abs(scores[n]) / biggest) * 100}%`;
    item.querySelector("b").textContent = scores[n].toFixed(1);
  });
}

// ---------- The training chart ----------

// history is a list of averages, one per SETTINGS.gamesPerPoint games.
// hover is the point under the mouse, or null.
function drawChart(history, hover = null) {
  const svg = $("chart");
  const width = svg.clientWidth;
  const height = svg.clientHeight;
  if (width === 0) return; // hidden

  const left = 30, right = 12, top = 10, bottom = 26;
  const perPoint = SETTINGS.gamesPerPoint;
  const highest = Math.max(10, Math.ceil(Math.max(0, ...history) / 10) * 10);
  const last = Math.max(1, history.length - 1);
  const x = (n) => left + (n / last) * (width - left - right);
  const y = (value) => height - bottom - (value / highest) * (height - top - bottom);

  const grid = [0, highest / 2, highest].map((value) => `
    <line class="grid" x1="${left}" x2="${width - right}" y1="${y(value)}" y2="${y(value)}"/>
    <text x="${left - 8}" y="${y(value) + 5}" text-anchor="end">${value}</text>`).join("");

  const line = history.map((value, n) => `${x(n)},${y(value)}`).join(" ");
  const marked = hover ?? history.length - 1;
  const marker = history.length === 0 ? "" : `
    ${hover === null ? "" : `<line class="grid" x1="${x(hover)}" x2="${x(hover)}" y1="${top}" y2="${height - bottom}"/>`}
    <circle cx="${x(marked)}" cy="${y(history[marked])}" r="5"/>`;
  const range = history.length < 2 ? "" : `
    <text x="${left}" y="${height - 5}">Game ${perPoint}</text>
    <text x="${width - right}" y="${height - 5}" text-anchor="end">Game ${history.length * perPoint}</text>`;

  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.innerHTML = `${grid}<polyline points="${line}"/>${marker}${range}`;

  $("reading").textContent = history.length === 0
    ? `The first point appears after ${perPoint} games.`
    : `Games ${marked * perPoint + 1} to ${(marked + 1) * perPoint}: ${history[marked].toFixed(1)} apples on average`;
}

// Which point of the chart is under the mouse?
function pointUnderMouse(event, history) {
  if (history.length === 0) return null;
  const box = $("chart").getBoundingClientRect();
  const share = (event.clientX - box.left - 30) / (box.width - 42);
  return Math.max(0, Math.min(history.length - 1, Math.round(share * (history.length - 1))));
}
