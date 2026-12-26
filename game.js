// game.js: THE RULES
//
// This file knows nothing about the screen, the keyboard, or time.
// You call game.step(action) and the world moves forward by one square.
//
// That separation matters for the neural network later: main.js calls step()
// about 10 times a second for you, but training can call the same step()
// thousands of times a second, with no drawing at all.

// The only three things a player (you or the network) can do each step.
// They are turns relative to where the snake is heading, not compass directions.
const ACTION = { LEFT: 0, HOLD: 1, RIGHT: 2 };

// The four headings, in clockwise order. y grows DOWNWARD, as on a screen.
// Because the order is clockwise, turning right is +1 and turning left is -1.
const DIRECTIONS = [
  { x: 0, y: -1 }, // 0: up
  { x: 1, y: 0 },  // 1: right
  { x: 0, y: 1 },  // 2: down
  { x: -1, y: 0 }, // 3: left
];

class SnakeGame {
  constructor(size = 20) {
    this.size = size; // the board is size x size squares
    this.reset();
  }

  // Start a new game.
  reset() {
    const middle = Math.floor(this.size / 2);

    // The snake is a list of squares. snake[0] is the head, the last is the tail.
    this.snake = [
      { x: middle, y: middle },
      { x: middle - 1, y: middle },
      { x: middle - 2, y: middle },
    ];
    this.direction = 1; // index into DIRECTIONS: heading right
    this.score = 0;
    this.steps = 0;
    this.over = false;
    this.won = false;
    this.food = this.pickFoodSquare();
  }

  // Move the world forward one step.
  // Returns what happened. Later we turn this into the network's reward.
  step(action) {
    if (this.over) return { ate: false, died: false };

    // 1. Turn. The "+ 4" and "% 4" wrap around: left of up (0) is left (3).
    if (action === ACTION.LEFT) this.direction = (this.direction + 3) % 4;
    if (action === ACTION.RIGHT) this.direction = (this.direction + 1) % 4;

    // 2. Find the square the head is about to enter.
    const move = DIRECTIONS[this.direction];
    const head = this.snake[0];
    const next = { x: head.x + move.x, y: head.y + move.y };
    this.steps++;

    // 3. Hitting a wall or the body ends the game.
    if (this.isDeadly(next)) {
      this.over = true;
      return { ate: false, died: true };
    }

    // 4. Add a new head. If we did not eat, remove the tail, so the snake
    //    appears to slide. If we did eat, keep the tail, so it grows by one.
    const ate = next.x === this.food.x && next.y === this.food.y;
    this.snake.unshift(next);

    if (ate) {
      this.score++;
      this.food = this.pickFoodSquare();
      if (this.food === null) { // no empty squares left: a perfect game
        this.over = true;
        this.won = true;
      }
    } else {
      this.snake.pop();
    }
    return { ate, died: false };
  }

  // Would the snake die if its head entered this square?
  // The network's "danger ahead / left / right" inputs will use this too.
  isDeadly(square) {
    const outside =
      square.x < 0 || square.y < 0 ||
      square.x >= this.size || square.y >= this.size;
    if (outside) return true;

    // Skip the tail: it moves out of the way during this same step.
    // (Food never sits on the snake, so the tail always moves in that case.)
    const bodyWithoutTail = this.snake.slice(0, -1);
    return bodyWithoutTail.some((part) => part.x === square.x && part.y === square.y);
  }

  // Choose a random empty square, or null if the board is full.
  pickFoodSquare() {
    const empty = [];
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        const taken = this.snake.some((part) => part.x === x && part.y === y);
        if (!taken) empty.push({ x, y });
      }
    }
    if (empty.length === 0) return null;
    return empty[Math.floor(Math.random() * empty.length)];
  }
}
