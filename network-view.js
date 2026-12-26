// network-view.js: A PICTURE OF THE NETWORK
//
//   left: the 11 inputs     middle: the 128 hidden neurons     right: the 3 scores
//
// It has two views, because "what it knows" and "what it is thinking" differ:
//
//   drawWeights(): used while training. A line is a WEIGHT, the thing that is
//                  learned. You see the connections grow as it trains.
//   drawSignal():  used in Watch AI. A line is a SIGNAL: value x weight, flowing
//                  through the network right now. The weights no longer change.
//
// Yellow raises the neuron it reaches. Blue lowers it. Stronger is thicker.
// Like the other drawing files, this one only reads.

const NET_COLORS = {
  up: "#ffc93d",
  down: "#5aa9ff",
  silent: "#5b4569",
  text: "#fff3d6",
  back: "#2b1736",
};

class NetworkView {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.selected = null; // the hidden neuron under the mouse, or null
  }

  // ---------- The two views ----------

  drawWeights(network) {
    const { hidden, output } = network.weights;

    // Fixed scales, so lines visibly get stronger as the weights grow.
    this.draw(network, {
      inputLine: (i, h) => hidden[h * network.inputCount + i] / 1.4,
      outputLine: (h, o) => output[o * network.hiddenCount + h] / 0.9,
      inputOn: () => true,
      hiddenOn: () => true,
      outputText: () => "",
      pick: null,
    });
  }

  drawSignal(network, inputs) {
    const scores = network.predict(inputs); // also fills network.hiddenValues
    const values = network.hiddenValues;
    const { hidden, output } = network.weights;

    // A hidden neuron whose total was negative was set to 0 by ReLU. It is
    // "silent": it sends nothing on, so we leave out its lines.
    const signalIn = (i, h) =>
      values[h] === 0 ? 0 : inputs[i] * hidden[h * network.inputCount + i];
    const signalOut = (h, o) => values[h] * output[o * network.hiddenCount + h];

    // Compare every line with the strongest one of this moment.
    let maxIn = 0.001;
    let maxOut = 0.001;
    for (let h = 0; h < network.hiddenCount; h++) {
      for (let i = 0; i < network.inputCount; i++) maxIn = Math.max(maxIn, Math.abs(signalIn(i, h)));
      for (let o = 0; o < network.outputCount; o++) maxOut = Math.max(maxOut, Math.abs(signalOut(h, o)));
    }

    this.draw(network, {
      inputLine: (i, h) => signalIn(i, h) / maxIn,
      outputLine: (h, o) => signalOut(h, o) / maxOut,
      inputOn: (i) => inputs[i] === 1,
      hiddenOn: (h) => values[h] > 0,
      outputText: (o) => scores[o].toFixed(1),
      pick: scores.indexOf(Math.max(...scores)),
    });
  }

  // ---------- The drawing they share ----------

  draw(network, view) {
    const { ctx, canvas } = this;
    this.width = canvas.clientWidth;
    this.height = canvas.clientHeight;
    if (this.width === 0) return; // hidden
    this.narrow = this.width < 310;
    const names = INPUTS.map(([full, short]) => (this.narrow ? short : full));
    this.fontSize = Math.max(10, Math.min(13, this.height / names.length - 1));
    const small = Math.max(1.6, Math.min(3.2, this.height / 110)); // hidden neuron size

    const sharp = window.devicePixelRatio || 1;
    canvas.width = Math.round(this.width * sharp);
    canvas.height = Math.round(this.height * sharp);
    ctx.setTransform(sharp, 0, 0, sharp, 0, 0);

    // Lines first, so the neurons sit on top of them.
    for (let h = 0; h < network.hiddenCount; h++) {
      if (this.selected !== null && this.selected !== h) continue;
      const middle = this.hiddenSpot(h, network);
      for (let i = 0; i < network.inputCount; i++) {
        this.line(this.inputSpot(i, network), middle, view.inputLine(i, h));
      }
      for (let o = 0; o < network.outputCount; o++) {
        this.line(middle, this.outputSpot(o, network), view.outputLine(h, o));
      }
    }
    ctx.globalAlpha = 1;

    ctx.textBaseline = "middle";
    for (let i = 0; i < network.inputCount; i++) {
      const spot = this.inputSpot(i, network);
      const on = view.inputOn(i);
      this.dot(spot, this.narrow ? 4 : 6, on ? NET_COLORS.up : NET_COLORS.silent);
      this.label(names[i], spot.x - (this.narrow ? 8 : 13), spot.y, "right", on);
    }
    for (let h = 0; h < network.hiddenCount; h++) {
      const on = view.hiddenOn(h);
      this.dot(this.hiddenSpot(h, network), h === this.selected ? 6 : small, on ? NET_COLORS.text : NET_COLORS.silent);
    }
    ["Left", "Hold", "Right"].forEach((name, o) => {
      const spot = this.outputSpot(o, network);
      const on = view.pick === null || view.pick === o;
      this.dot(spot, (view.pick === o ? 12 : 8) * (this.narrow ? 0.7 : 1), on ? NET_COLORS.up : NET_COLORS.silent);
      const text = view.outputText(o);
      const gap = this.narrow ? 11 : 18;
      this.label(name, spot.x + gap, spot.y - (text ? 9 : 0), "left", on);
      if (text) this.label(text, spot.x + gap, spot.y + 9, "left", on);
    });
  }

  // strength runs from -1 (strongest blue) to 1 (strongest yellow).
  line(from, to, strength) {
    const size = Math.min(1, Math.abs(strength));
    if (size < 0.12) return; // too weak to matter: skip it, or all is a blur
    const { ctx } = this;
    ctx.globalAlpha = size * size * 0.85;
    ctx.lineWidth = 0.5 + size * 1.5;
    ctx.strokeStyle = strength > 0 ? NET_COLORS.up : NET_COLORS.down;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }

  dot(spot, radius, color) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = NET_COLORS.back;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  label(text, x, y, align, on) {
    const { ctx } = this;
    ctx.globalAlpha = on ? 1 : 0.65;
    ctx.font = `500 ${this.fontSize}px Fredoka, system-ui, sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = NET_COLORS.text;
    ctx.fillText(text, x, y);
    ctx.globalAlpha = 1;
  }

  // ---------- Where each neuron goes ----------

  // Room for the names on each side.
  get leftEdge() { return this.narrow ? 73 : 132; }
  get rightEdge() { return this.width - (this.narrow ? 46 : 62); }

  inputSpot(i, network) {
    return { x: this.leftEdge, y: this.height * ((i + 0.5) / network.inputCount) };
  }

  outputSpot(o, network) {
    return { x: this.rightEdge, y: this.height * ((o + 0.5) / network.outputCount) };
  }

  // One column of 128 would be too tight, so they zigzag over 4 columns.
  hiddenSpot(h, network) {
    const center = (this.leftEdge + this.rightEdge) / 2;
    return {
      x: center + ((h % 4) - 1.5) * (this.narrow ? 6 : 10),
      y: 12 + (this.height - 24) * (h / Math.max(1, network.hiddenCount - 1)),
    };
  }

  // Select the hidden neuron nearest to the mouse, if one is close enough.
  selectAt(event, network) {
    const box = this.canvas.getBoundingClientRect();
    let nearest = null;
    let nearestDistance = 14;
    for (let h = 0; h < network.hiddenCount; h++) {
      const spot = this.hiddenSpot(h, network);
      const distance = Math.hypot(spot.x - (event.clientX - box.left), spot.y - (event.clientY - box.top));
      if (distance < nearestDistance) {
        nearest = h;
        nearestDistance = distance;
      }
    }
    this.selected = nearest;
  }
}
