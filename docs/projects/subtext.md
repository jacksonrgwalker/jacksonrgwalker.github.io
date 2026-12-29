---
tags: ["Puzzles", "Word Games"]
layout: game
art: subtext
play_url: https://subtext.jwalk.io/
description: "A cooperative word game for two, where every guess is also a clue."
title: "Subtext"
order_index: 16
project_date: "Dec 2026"
pinned: true
---

You and a friend each have a secret word. You take turns sending a single word, which is both a guess at their secret and a clue to yours.

Each guess replaces your last one. You win if you’re both right at the same time before you run out of turns.

You can also practice with an AI teammate.

<!-- case study -->

## Building the AI teammate

The teammate has to work out whether each word is a clue, a guess or both, then reply with one useful word. It sees only what a person in its seat would see: its own word, the exchange so far and the turn count. Your secret is never sent to the model.

Each turn takes one model call. The model returns the words it reads as your clues, its best guesses at your secret and possible clues for its own. Code then picks the move, skipping illegal words and guesses the exchange has already ruled out.

### Choosing a model

I tested models on three things:

- 24 positions from different points in a game, each with a set of acceptable moves
- 12 full games with a scripted partner
- 8 games picked up after a wrong guess or a change of direction

I screened ten combinations of model and reasoning effort on the positions. Two cheaper ones passed all 24, so I compared them with GPT-5.4, which ran the Easy level at the time. Every case was played three times.

| | GPT-5.4 | GPT-6.1 Sol | GPT-6.1 Terra |
| --- | ---: | ---: | ---: |
| Full games won | 36 of 36 | 36 of 36 | 33 of 36 |
| Positions passed | 67 of 72 | 70 of 72 | 68 of 72 |
| Recoveries won | 21 of 24 | 21 of 24 | 23 of 24 |
| Failed requests | 0 of 224 | 0 of 208 | 5 of 212 |
| 95th percentile response | 9.55 s | 5.02 s | 3.85 s |
| Estimated cost of 1,000 games | $13.26 | $6.06 | $2.84* |

\* Leaves out the failed requests, which reported no usage.

I chose Sol. It matched GPT-5.4’s 36 wins at an estimated 54% lower cost per game, and its 95th percentile response time fell from 9.55 to 5.02 seconds. Terra was faster and cheaper, but five of its requests timed out.

Easy, Medium and Hard all use the same model and strategy. Only the secret words get harder.

### Limits of the test

The 36 games are 12 setups played three times each, and the costs are estimates from token counts and list prices. The scripted partner knows a fixed set of words and can be easier to play with than a person. The results were enough to choose a model, but they don’t show how often the teammate wins with real people.
