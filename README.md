# Two-key snake

**[Play it here](https://aakhalilian.github.io/snake-2d/)**

A snake game you can play with two keys, then train a small neural network to play for you, right in the browser.

The network, backpropagation and deep Q-learning (DQN) are all written from scratch in plain JavaScript. There are no machine learning libraries, no dependencies and no build step, and the code is commented to be read as a way of learning how it works.

## Run it locally

Clone the repo and open `index.html` in a browser:

```
git clone https://github.com/aakhalilian/snake-2d.git
```

The page loads one font from Google Fonts. Offline, it falls back to another font and everything else still works.

## The three modes

- **Play**: you steer. Below the board you can see what the network would see, and how it would score each move.
- **Train**: the network plays game after game and learns, with a live chart of its average score. Run it at 10, 50 or 500 moves per second, or at Max for as fast as the browser allows. Keep the tab visible while it trains.
- **Watch AI**: the best network so far plays, with a live diagram of the signals flowing through it.

| Key | Action |
| --- | --- |
| Left arrow | Turn left, from the snake's point of view |
| Right arrow | Turn right, from the snake's point of view |
| Space | Start, pause or resume |

On a touch screen, use the turn buttons under the board.

The best network, your best score and the speed settings are saved in the browser's local storage. A network is first saved after 100 games of training.

## How it learns

Each move, the game is turned into 11 inputs, each 0 or 1:

- **Danger** ahead, to the left and to the right
- **Heading** up, right, down or left
- **Food** above, to the right, below or to the left

These pass through 128 hidden neurons (ReLU) to 3 outputs: a score for turning left, holding course and turning right. Each score is a guess of the total future reward for that move, and the highest one wins.

The only teaching signal is the reward:

| Event | Reward |
| --- | --- |
| Eats an apple | +10 |
| Dies | -10 |
| Any other move | -0.01 |

Training starts with random moves, which fade out over the first 200 games. The trainer remembers up to 50,000 past moves and studies random batches of them (experience replay). It takes its learning targets from an older copy of the network (a target network), which keeps training stable.

The network only sees the squares right next to its head, not the whole board, so a long snake can still trap itself.

## Things to try

- Change the rewards in `getReward()` in `brain.js`.
- Tune the learning rate, discount, exploration and more in `SETTINGS` at the top of `trainer.js`.
- Give the network new inputs by editing both `INPUTS` and `getInputs()` in `brain.js`.

After a change, press **Erase and start over** in Train mode to learn from scratch. A saved network no longer fits if you change the number of inputs or hidden neurons, so training then starts over by itself.

## The code

| File | What it does |
| --- | --- |
| `game.js` | The rules of snake, with no drawing or timing |
| `brain.js` | The network's inputs and rewards |
| `network.js` | The neural network: prediction, backpropagation and the Adam optimizer |
| `trainer.js` | Deep Q-learning and its settings |
| `render.js` | Draws the board |
| `view.js` | The stats, the input and score panels, and the training chart |
| `network-view.js` | The network diagram |
| `main.js` | The three modes, the clock, controls and saving |

The first four files are the best place to start, in that order.

## License

[MIT](LICENSE)
