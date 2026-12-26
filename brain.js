// brain.js: WHAT THE NETWORK SEES, AND WHAT IT IS REWARDED FOR
//
// A network only understands numbers. This file turns the game into 11 numbers,
// and turns "what just happened" into one number: the reward.

// Each input has a full name, and a short one for narrow screens.
const INPUTS = [
  ["Danger ahead", "Danger ↑"], ["Danger left", "Danger ←"], ["Danger right", "Danger →"],
  ["Heading up", "Head ↑"], ["Heading right", "Head →"], ["Heading down", "Head ↓"], ["Heading left", "Head ←"],
  ["Food above", "Food ↑"], ["Food to the right", "Food →"], ["Food below", "Food ↓"], ["Food to the left", "Food ←"],
];

// Look at the game and return 11 numbers, each 0 (no) or 1 (yes).
function getInputs(game) {
  const head = game.snake[0];
  const food = game.food || head; // no food is left after a perfect game

  // The square the head would enter if it turned by this much.
  const squareAfter = (turn) => {
    const move = DIRECTIONS[(game.direction + turn) % 4];
    return { x: head.x + move.x, y: head.y + move.y };
  };

  return [
    game.isDeadly(squareAfter(0)), // ahead
    game.isDeadly(squareAfter(3)), // left
    game.isDeadly(squareAfter(1)), // right

    game.direction === 0,
    game.direction === 1,
    game.direction === 2,
    game.direction === 3,

    food.y < head.y, // above (y grows downward)
    food.x > head.x, // to the right
    food.y > head.y, // below
    food.x < head.x, // to the left
  ].map(Number); // true -> 1, false -> 0
}

// The only teaching signal the network ever gets.
// Try changing these numbers and see how the snake's behavior changes.
function getReward(result) {
  if (result.died) return -10;
  if (result.ate) return 10;
  return -0.01; // a tiny cost per step, so wandering is worse than eating
}

// The network's move: the action with the highest predicted score.
function bestAction(network, inputs) {
  const scores = network.predict(inputs);
  return scores.indexOf(Math.max(...scores));
}
