---
tags: ["Puzzles", "Word Games"]
layout: game
art: subtext
play_url: https://subtext.jwalk.io/
description: "A word game for two. Every guess you make is also a clue for your partner."
title: "Subtext"
order_index: 16
project_date: "Dec 2026"
pinned: true
---

You and a friend each have a secret word. Take turns sending a single word that doubles as a guess at theirs and a clue to yours.

Each guess replaces your last one. To win, you both have to be right at the same time, before you run out of turns.

Playing solo? Try a practice round with an AI teammate.

<!-- case study -->

## How I built the AI teammate

### The problem

Every word in Subtext could be a clue, a guess or both. A good teammate has to work out which one you meant, then answer with a single word that helps. It also has to play fair, without knowing your secret.

### The approach

The teammate sees only what a person in its seat would see. It gets its own word, the exchange so far and the turn count. Your secret never goes to the model.

Each turn takes one model call. The model returns a private plan with the words it reads as your clues, its best guesses at your secret and new clues for its own. Then ordinary code picks the move. It skips illegal words and guesses the exchange has already ruled out, and it decides when to guess and when to help you.

To choose the model, I built a test with three parts:

- 24 positions from different points in a game, each with a set of acceptable moves
- 12 full games with a scripted partner
- 8 games picked up after a wrong guess or a change of direction

I screened ten combinations of model and reasoning effort on the positions. The two cheaper ones that passed all 24 went up against GPT-5.4, which ran the Easy level at the time, with every case played three times.

| | GPT-5.4 | GPT-6.1 Sol | GPT-6.1 Terra |
| --- | ---: | ---: | ---: |
| Full games won | 36 of 36 | 36 of 36 | 33 of 36 |
| Positions passed | 67 of 72 | 70 of 72 | 68 of 72 |
| Recoveries won | 21 of 24 | 21 of 24 | 23 of 24 |
| Failed requests | 0 of 224 | 0 of 208 | 5 of 212 |
| 95th percentile response | 9.55 s | 5.02 s | 3.85 s |
| Estimated cost of 1,000 games | $13.26 | $6.06 | $2.84* |

\* Leaves out the failed requests, which reported no usage.

### The tradeoffs

**Reliable over cheapest.** Terra was the fastest and cost less than half as much as Sol. It also timed out five times, and I counted each one as a miss. I chose Sol.

**One good teammate at every level.** Easy, Medium and Hard use the same model and the same strategy. The secret words get harder. The teammate doesn’t get worse.

**A partner who follows a script.** The scripted partner makes games cheap to repeat, but it only knows a fixed set of words. It missed “haystack” as a clue for “needle” three times. It can also be much easier to play with than a person, so a perfect score here only goes so far.

### The result

Sol matched GPT-5.4’s 36 wins at an estimated 54% lower cost per game. Its slowest responses got quicker too, with the 95th percentile falling from 9.55 to 5.02 seconds.

Those 36 games are 12 setups played three times each, and the costs come from token counts and list prices. That was enough to pick a model. It doesn’t tell me how often the teammate wins with real people.
