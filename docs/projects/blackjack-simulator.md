---
tags: ["pure python", "simulation", "blackjack"]
description: "A blackjack simulator in pure Python for comparing strategies over thousands of rounds."
layout: project
order_index: 5
project_date: "Mar 2021"
---

# Blackjack Simulator

[GitHub](https://github.com/jacksonrgwalker/blackjack-simulator)

A blackjack simulator written in pure Python.

Start by creating the players and the dealer.
```python
from blackjack import Player, Dealer, Table, Game, DealerStrat

jack = Player(strategy = DealerStrat(max_hit_value=18), name='Jack')
zack = Player(strategy = DealerStrat(max_hit_value=17), name='Zack')
cody = Player(strategy = DealerStrat(max_hit_value=16), name='Cody')

dealer=Dealer(strategy = DealerStrat(max_hit_value=16))
```

`DealerStrat` works like the rule casino dealers follow: hit up to a set value, then stay. You can also write your own strategies.

Next, seat the players at a table and start the game.

```python
big_table = Table(dealer, players=[jack,zack,cody])

game = Game(table=big_table)
game.simulate_rounds(1, verbose=True, delay=1)
```
![example clip](https://github.com/jacksonrgwalker/blackjack-simulator/blob/main/example.gif?raw=true)

`summary()` shows the results. This example is from a game after three rounds.
```python
game.summary()
```
```
Number of rounds simulated:          3
Jack | Win Rate: 0.6667 | Draw Rate: 0.0000
Zack | Win Rate: 0.3333 | Draw Rate: 0.0000
Cody | Win Rate: 0.6667 | Draw Rate: 0.0000
```

To compare strategies, simulate many rounds. Here, players who hit up to 13 or 14 won most often.

```python
players = [Player(strategy = DealerStrat(max_hit_value=i), name=f'Max Hit on {i}') for i in range(9,21)]
dealer=Dealer(strategy = DealerStrat(max_hit_value=16))
big_table = Table(dealer, players=players)
game = Game(table=big_table, min_cards_to_reshuffle=50)
game.simulate_rounds(50_000, verbose=False, delay=0)
game.summary()
```
```
Number of rounds simulated:     50,000
Max Hit on 9 | Win Rate: 0.3866 | Draw Rate: 0.0595
Max Hit on 10 | Win Rate: 0.3980 | Draw Rate: 0.0632
Max Hit on 11 | Win Rate: 0.4108 | Draw Rate: 0.0694
Max Hit on 12 | Win Rate: 0.4150 | Draw Rate: 0.0728
Max Hit on 13 | Win Rate: 0.4174 | Draw Rate: 0.0820
Max Hit on 14 | Win Rate: 0.4172 | Draw Rate: 0.0875
Max Hit on 15 | Win Rate: 0.4101 | Draw Rate: 0.0985
Max Hit on 16 | Win Rate: 0.4064 | Draw Rate: 0.1041
Max Hit on 17 | Win Rate: 0.3993 | Draw Rate: 0.0896
Max Hit on 18 | Win Rate: 0.3611 | Draw Rate: 0.0759
Max Hit on 19 | Win Rate: 0.2931 | Draw Rate: 0.0596
Max Hit on 20 | Win Rate: 0.1541 | Draw Rate: 0.0226
```
![bar chart](https://github.com/jacksonrgwalker/blackjack-simulator/blob/main/results.png?raw=true)
