// network.js: THE NEURAL NETWORK, FROM SCRATCH
//
//   11 inputs  ->  128 hidden neurons  ->  3 outputs (left, hold, right)
//
// It knows nothing about snakes. It does two things:
//   predict(): inputs in, scores out.
//   learn():   nudge every weight so that one score gets closer to a target.

class NeuralNetwork {
  constructor(inputCount, hiddenCount, outputCount) {
    this.inputCount = inputCount;
    this.hiddenCount = hiddenCount;
    this.outputCount = outputCount;

    // These four lists ARE the network. Everything it learns is stored here.
    // A weight says how strongly one neuron affects another.
    // A bias is a neuron's starting value before any input arrives.
    this.weights = {
      hidden: new Float64Array(hiddenCount * inputCount),
      hiddenBias: new Float64Array(hiddenCount),
      output: new Float64Array(outputCount * hiddenCount),
      outputBias: new Float64Array(outputCount),
    };

    // Start with small random weights. If all were equal, every hidden neuron
    // would learn the same thing.
    this.randomize(this.weights.hidden, Math.sqrt(2 / inputCount));
    this.randomize(this.weights.output, Math.sqrt(1 / hiddenCount));

    // Used by learn(). The gradient says which way to nudge each weight.
    this.gradients = this.zerosLikeWeights();
    this.momentum = this.zerosLikeWeights();
    this.spread = this.zerosLikeWeights();
    this.updates = 0;
  }

  // ---------- Predict (the "forward pass") ----------

  predict(inputs) {
    const { hidden, hiddenBias, output, outputBias } = this.weights;

    // Each hidden neuron adds up (input x weight) for every input, plus its bias.
    // Then ReLU: negative totals become 0. Without this bend, the whole network
    // could only ever learn straight-line relationships.
    this.hiddenValues = new Float64Array(this.hiddenCount);
    for (let h = 0; h < this.hiddenCount; h++) {
      let total = hiddenBias[h];
      for (let i = 0; i < this.inputCount; i++) {
        total += inputs[i] * hidden[h * this.inputCount + i];
      }
      this.hiddenValues[h] = Math.max(0, total);
    }

    // Each output does the same with the hidden values, but without ReLU,
    // because a score is allowed to be negative.
    const scores = [];
    for (let o = 0; o < this.outputCount; o++) {
      let total = outputBias[o];
      for (let h = 0; h < this.hiddenCount; h++) {
        total += this.hiddenValues[h] * output[o * this.hiddenCount + h];
      }
      scores.push(total);
    }
    return scores;
  }

  // ---------- Learn (the "backward pass", or backpropagation) ----------

  // batch is a list of { inputs, action, target }, meaning:
  // "for these inputs, the score of this action should have been target".
  learn(batch, learningRate) {
    for (const name in this.gradients) this.gradients[name].fill(0);
    for (const example of batch) this.addGradients(example, batch.length);
    this.updateWeights(learningRate);
  }

  // Work out how much each weight contributed to the error.
  addGradients({ inputs, action, target }, batchSize) {
    const { output } = this.weights;
    const g = this.gradients;

    // How wrong was the score? Positive means it was too high.
    const scores = this.predict(inputs);
    let error = scores[action] - target;
    error = Math.max(-1, Math.min(1, error)); // one big surprise must not wreck the network
    error /= batchSize;                       // average over the batch

    // Only the action that was taken is corrected. We never found out what
    // the other two would have led to.
    g.outputBias[action] += error;
    for (let h = 0; h < this.hiddenCount; h++) {
      if (this.hiddenValues[h] === 0) continue; // it was silent, so it is not to blame

      const position = action * this.hiddenCount + h;
      g.output[position] += error * this.hiddenValues[h];

      // Pass the blame back: a hidden neuron's share of the error is
      // the error times the weight that connects it to the output.
      const blame = error * output[position];
      g.hiddenBias[h] += blame;
      for (let i = 0; i < this.inputCount; i++) {
        g.hidden[h * this.inputCount + i] += blame * inputs[i];
      }
    }
  }

  // Nudge every weight against its gradient. The simplest version would be:
  //     weight -= learningRate * gradient
  // This is "Adam", which adds two improvements: it smooths the gradient over
  // time (momentum), and gives each weight its own step size (spread).
  updateWeights(learningRate) {
    this.updates++;
    const warmupM = 1 - Math.pow(0.9, this.updates);
    const warmupS = 1 - Math.pow(0.999, this.updates);

    for (const name in this.weights) {
      const w = this.weights[name];
      const g = this.gradients[name];
      const m = this.momentum[name];
      const s = this.spread[name];
      for (let k = 0; k < w.length; k++) {
        m[k] = 0.9 * m[k] + 0.1 * g[k];
        s[k] = 0.999 * s[k] + 0.001 * g[k] * g[k];
        w[k] -= (learningRate * (m[k] / warmupM)) / (Math.sqrt(s[k] / warmupS) + 1e-8);
      }
    }
  }

  // ---------- Save, load, copy ----------

  // Plain lists of numbers, ready for JSON and local storage.
  exportWeights() {
    const plain = {};
    for (const name in this.weights) {
      plain[name] = Array.from(this.weights[name], (n) => Number(n.toFixed(5)));
    }
    return plain;
  }

  importWeights(plain) {
    for (const name in this.weights) {
      // Saved weights only fit a network of the same shape.
      if (plain[name].length !== this.weights[name].length) throw new Error("Wrong network size");
      this.weights[name].set(plain[name]);
    }
  }

  // ---------- Small helpers ----------

  randomize(list, size) {
    for (let k = 0; k < list.length; k++) list[k] = (Math.random() * 2 - 1) * size;
  }

  zerosLikeWeights() {
    const zeros = {};
    for (const name in this.weights) zeros[name] = new Float64Array(this.weights[name].length);
    return zeros;
  }
}
