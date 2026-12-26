// trainer.js: LEARNING BY TRIAL AND ERROR (deep Q-learning, or DQN)
//
// The network's 3 outputs are guesses of: "if I do this now, how much reward
// will I collect from here on?" Training makes those guesses more accurate.
// Playing well is then simple: pick the action with the highest guess.
//
// Try changing these settings. They are the usual knobs to tune.
const SETTINGS = {
  hiddenNeurons: 128,
  learningRate: 0.001,  // how big each nudge is
  discount: 0.9,        // how much the future counts: 0 = only now, 1 = forever
  exploreGames: 200,    // random moves fade out over this many games
  memorySize: 50000,    // how many past moves to remember
  batchSize: 64,        // how many memories to study at once
  learnEvery: 4,        // study once every this many moves
  syncEvery: 1000,      // refresh the target network every this many moves
  gamesPerPoint: 20,    // one chart point is the average of this many games
};

class Trainer {
  constructor(boardSize) {
    this.game = new SnakeGame(boardSize);
    this.startOver();
  }

  startOver() {
    this.network = this.newNetwork();       // the one that learns
    this.targetNetwork = this.newNetwork(); // an older copy, see studyMemories()
    this.targetNetwork.importWeights(this.network.exportWeights());
    this.bestNetwork = this.newNetwork();   // the best version so far, used by Watch AI
    this.bestAverage = -1;

    this.memory = [];
    this.moves = 0;
    this.games = 0;
    this.record = 0;        // best score in a single game
    this.recentScores = []; // the last 100 games
    this.history = [];      // the points on the chart
    this.game.reset();
    this.hungrySteps = 0;
  }

  newNetwork() {
    return new NeuralNetwork(INPUTS.length, SETTINGS.hiddenNeurons, 3);
  }

  // The chance of a random move: 100% at first, fading to 0%.
  // Without random moves, the snake would never discover food in the first place.
  get exploration() {
    return Math.max(0, 1 - this.games / SETTINGS.exploreGames);
  }

  // The network that plays in Watch AI: the best one, once there is one.
  get player() {
    return this.bestAverage < 0 ? this.network : this.bestNetwork;
  }

  get average() {
    if (this.recentScores.length === 0) return 0;
    return this.recentScores.reduce((a, b) => a + b, 0) / this.recentScores.length;
  }

  // Play one move of the training game, remember it, and sometimes study.
  trainOneMove() {
    const { game } = this;

    // 1. LOOK at the game.
    const inputs = getInputs(game);

    // 2. ACT: sometimes at random, otherwise the network's best guess.
    const action = Math.random() < this.exploration
      ? Math.floor(Math.random() * 3)
      : bestAction(this.network, inputs);

    // 3. SEE what happened.
    const result = game.step(action);
    const memory = {
      inputs,
      action,
      reward: getReward(result),
      nextInputs: getInputs(game),
      ended: game.over,
    };

    // 4. REMEMBER it. When the memory is full, overwrite the oldest.
    this.memory[this.moves % SETTINGS.memorySize] = memory;
    this.moves++;

    // 5. STUDY some memories.
    if (this.moves % SETTINGS.learnEvery === 0) this.studyMemories();
    if (this.moves % SETTINGS.syncEvery === 0) {
      this.targetNetwork.importWeights(this.network.exportWeights());
    }

    // End the game on death, or if the snake is going in circles.
    this.hungrySteps = result.ate ? 0 : this.hungrySteps + 1;
    if (game.over || this.hungrySteps > hungerLimit(game)) this.finishGame();
  }

  studyMemories() {
    if (this.memory.length < 1000) return; // wait for some variety

    // Random memories, not the latest ones. Moves in a row look almost the same,
    // and studying only those makes the network forget everything else.
    const batch = [];
    for (let n = 0; n < SETTINGS.batchSize; n++) {
      const { inputs, action, reward, nextInputs, ended } =
        this.memory[Math.floor(Math.random() * this.memory.length)];

      // THE KEY IDEA. What should this action's score have been?
      //     the reward we got + the best we expect from the next position
      // The second part is the network's own guess, so it learns from itself:
      // food is good, so one square before food is good, so two before is, ...
      //
      // The guess comes from an older, frozen copy (the target network).
      // Otherwise the target would move every time we take a step toward it.
      let target = reward;
      if (!ended) {
        target += SETTINGS.discount * Math.max(...this.targetNetwork.predict(nextInputs));
      }
      batch.push({ inputs, action, target });
    }
    this.network.learn(batch, SETTINGS.learningRate);
  }

  finishGame() {
    const { score } = this.game;
    this.games++;
    this.record = Math.max(this.record, score);
    this.recentScores.push(score);
    if (this.recentScores.length > 100) this.recentScores.shift();

    if (this.games % SETTINGS.gamesPerPoint === 0) {
      const latest = this.recentScores.slice(-SETTINGS.gamesPerPoint);
      this.history.push(latest.reduce((a, b) => a + b, 0) / latest.length);

      // Training is bumpy, and the newest network is not always the best one.
      // So keep a copy whenever the average over 100 games is a new high.
      if (this.recentScores.length === 100 && this.average > this.bestAverage) {
        this.bestAverage = this.average;
        this.bestNetwork.importWeights(this.network.exportWeights());
      }
    }

    this.game.reset();
    this.hungrySteps = 0;
  }

  // ---------- Save and load ----------

  exportProgress() {
    return {
      weights: this.bestNetwork.exportWeights(),
      bestAverage: this.bestAverage,
      games: this.games,
      record: this.record,
      history: this.history,
    };
  }

  // Carry on from the best network. The memory of past moves is not saved,
  // so the snake plays a little first before it studies again.
  importProgress(saved) {
    this.startOver();
    for (const network of [this.network, this.targetNetwork, this.bestNetwork]) {
      network.importWeights(saved.weights);
    }
    this.bestAverage = saved.bestAverage;
    this.games = saved.games;
    this.record = saved.record;
    this.history = saved.history;
  }
}

// How many steps without food before we call it "going in circles".
function hungerLimit(game) {
  return 200 + 20 * game.snake.length;
}
