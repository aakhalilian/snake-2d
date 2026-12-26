// render.js: THE DRAWING
//
// Reads the game and paints it on the canvas. It never changes the game,
// so we can leave it out completely while training.

const COLORS = {
  board: "#2b1736",
  boardAlt: "#321c3f",
  snake: "#ffb59e",
  belly: "#ff8f73",
  dead: "#a08aa8",
  eye: "#2b1736",
  food: "#e8274b",
  shine: "#ff8a9d",
  leaf: "#7fc46b",
};

class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
  }

  draw(game) {
    // Match the canvas to its size on screen, so it stays sharp.
    const pixels = Math.round(this.canvas.clientWidth * (window.devicePixelRatio || 1));
    if (this.canvas.width !== pixels) {
      this.canvas.width = pixels;
      this.canvas.height = pixels;
    }

    // From here on, 1 unit = 1 square. The game's x and y can be used directly.
    const scale = pixels / game.size;
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);

    this.drawBoard(game);
    if (game.food) this.drawFood(game.food);
    this.drawSnake(game);
  }

  drawBoard(game) {
    const { ctx } = this;
    ctx.fillStyle = COLORS.board;
    ctx.fillRect(0, 0, game.size, game.size);

    // A quiet checkerboard, so you can see the squares the network will see.
    ctx.fillStyle = COLORS.boardAlt;
    for (let y = 0; y < game.size; y++) {
      for (let x = y % 2; x < game.size; x += 2) ctx.fillRect(x, y, 1, 1);
    }
  }

  drawFood({ x, y }) {
    this.circle(x + 0.5, y + 0.55, 0.38, COLORS.food);
    this.circle(x + 0.38, y + 0.43, 0.09, COLORS.shine);
    const { ctx } = this;
    ctx.fillStyle = COLORS.leaf;
    ctx.beginPath();
    ctx.ellipse(x + 0.62, y + 0.15, 0.18, 0.09, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawSnake(game) {
    const { ctx } = this;
    const bodyColor = game.over && !game.won ? COLORS.dead : COLORS.snake;

    // The body is one thick line through the middle of every square.
    const trace = (width, color) => {
      ctx.beginPath();
      for (const part of game.snake) ctx.lineTo(part.x + 0.5, part.y + 0.5);
      ctx.lineWidth = width;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = color;
      ctx.stroke();
    };
    trace(0.76, bodyColor);
    if (bodyColor === COLORS.snake) trace(0.2, COLORS.belly);

    // The head, with eyes set forward and to each side of the heading.
    const head = game.snake[0];
    const f = DIRECTIONS[game.direction];                 // forward
    const s = DIRECTIONS[(game.direction + 1) % 4];       // sideways
    const cx = head.x + 0.5;
    const cy = head.y + 0.5;
    this.circle(cx, cy, 0.47, bodyColor);
    for (const side of [-1, 1]) {
      const ex = cx + f.x * 0.12 + s.x * 0.22 * side;
      const ey = cy + f.y * 0.12 + s.y * 0.22 * side;
      this.circle(ex, ey, 0.15, "#ffffff");
      this.circle(ex + f.x * 0.05, ey + f.y * 0.05, 0.08, COLORS.eye);
    }
  }

  circle(x, y, radius, color) {
    const { ctx } = this;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}
