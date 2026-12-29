---
tags: ["Gen AI", "Trivia", "History"]
layout: game
art: knewit
play_url: https://knewit.jwalk.io/
description: "A daily history quiz where you type answers in your own words."
title: "knewit"
order_index: 14
project_date: "Nov 2024"
pinned: true
---

A daily quiz about events that happened on this day in history. You have 30 seconds to answer each question, and you type the answer in your own words.

The questions are generated from Wikimedia’s “On this day” feed.

<!-- case study -->

## Grading typed answers

The grader has to accept “Shakespear” for Shakespeare but reject “Albert” for Albert Einstein, and it has to do it while the clock is running.

Code handles the simple cases, such as an exact match or “7 billion” for “seven billion.” Everything else goes to a model along with the question and the correct answer. Verdicts are saved, so a repeated guess doesn’t need another call.

### Choosing a model

I compared two graders on 80 labeled answers, half right and half wrong, including typos, acronyms, double guesses and attempts to manipulate the grader. GPT-5.4 nano wrote out a verdict. GPT-6 Luna, called through OpenAI’s Decisions endpoint, returned the probability that an answer was right. Both followed the same rules and saw every answer twice.

| | Written verdict | Probability |
| --- | ---: | ---: |
| Median response | 946 ms | 116 ms |
| 95th percentile | 1,389 ms | 235 ms |
| Wrong answers accepted | 3 of 80 | 0 of 80 |
| Right answers rejected | 2 of 80 | 0 of 80 |
| Cost of all 160 calls | $0.016 | $0.006 |

I chose the probability grader. These times cover only the model calls, measured from my Mac, so they leave out the rest of the trip through the game.

### Details

- **Threshold:** An answer counts if the model scores it at 0.5 or higher. Some cases are close. “Pariss” scored 0.59 and “Reagan or Carter” scored 0.48.
- **Exact matches:** An earlier shortcut accepted any guess that contained the correct answer, so “not Paris” counted as Paris. Now a partial match goes to the model.
- **Failures:** If the model call fails, the guess is marked wrong. This once hid an outage, when the live game was calling a model that was no longer available. Players can now challenge a grade and have a second model review it.

After playing with the new grader, I added answers the first test had missed, such as “space station” for the International Space Station. On the larger set of 104, the original rules got 6 of 208 tries wrong. The revised rules got them all right, with a median near 160 ms. I revised the rules using those same answers, so new ones could still trip it up.
