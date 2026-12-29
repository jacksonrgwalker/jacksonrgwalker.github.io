---
tags: ["Gen AI", "Trivia", "History"]
layout: game
art: knewit
play_url: https://knewit.jwalk.io/
description: "A daily trivia quiz about what happened on this day in history."
title: "knewit"
order_index: 14
project_date: "Nov 2024"
pinned: true
---

How much do you know about today’s date? Race the clock to answer questions about events that happened on this day in history.

I generate the questions from Wikimedia’s “On this day” feed. You can answer in your own words.

<!-- case study -->

## How I built the answer grader

### The problem

You get 30 seconds a question and type your answer in your own words. “Shakespear” should count for Shakespeare. “Albert” isn’t enough for Albert Einstein. The grader has to tell the difference while the clock is running.

### The approach

Code handles the easy calls, like an exact match or “7 billion” for “seven billion.” Everything else goes to a model along with the question and the right answer. I save each verdict so the same guess doesn’t need a second call.

To choose the model, I compared two graders on 80 labeled answers, half right and half wrong. The set leans on hard cases like typos, acronyms, double guesses and attempts to talk the grader into a yes. The labels were written before either model ran. Both graders followed the same rules and saw every answer twice.

The first grader, GPT-5.4 nano, wrote out a verdict. The second used GPT-6 Luna through OpenAI’s Decisions endpoint, which returns the probability that an answer is right.

| | Written verdict | Probability |
| --- | ---: | ---: |
| Median response | 946 ms | 116 ms |
| 95th percentile | 1,389 ms | 235 ms |
| Wrong answers accepted | 3 of 80 | 0 of 80 |
| Right answers rejected | 2 of 80 | 0 of 80 |
| Cost of all 160 calls | $0.016 | $0.006 |

### The tradeoffs

**How strict to be.** I accept anything the model scores at 0.5 or higher. At 0.75 it would have rejected 4 of the 80 tries at right answers. The margin is thin, though. “Pariss” scored 0.59 and “Reagan or Carter” scored 0.48.

**What the model never sees.** My old shortcut accepted any guess that contained the right answer, so “not Paris” counted as Paris. It let through 16 of the 40 wrong answers whichever model I used. Now the shortcut only takes exact matches, and partial answers go to the model.

**What happens when the model fails.** The guess is marked wrong. That kept bad answers out, but it also hid an outage. The live game was still calling an older model that was no longer available, so guesses that needed a model were being turned down. I moved the game to the new grader, then added a way to challenge a grade and have a second model review it.

### The result

The new grader cut the median model response from 946 ms to 116 ms and made no mistakes on the 80 answers. I timed the model calls from my Mac, so those numbers leave out the rest of the trip through the game.

Playing the game soon turned up answers the test had missed, like “space station” for the International Space Station. I grew the set to 104 answers and rewrote the rules. The earlier rules got 6 of 208 tries wrong. The new ones got them all right, with a median near 160 ms. I tuned the rules on those same answers, so I read that as a check against old mistakes, not proof the grader is perfect.
