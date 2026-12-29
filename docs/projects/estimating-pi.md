---
tags: ["monte carlo", "pure python", "simulation"]
description: "A Monte Carlo estimate of π using random darts thrown at a board."
layout: project
order_index: 6
project_date: "Feb 2022"
---
# Estimating Pi With Py

[GitHub](https://github.com/jacksonrgwalker/pi-dart)

Using the [Monte Carlo method](https://en.wikipedia.org/wiki/Monte_Carlo_method), which uses repeated random sampling, we can estimate the value of $$\pi$$. I wrote the code around the classic example of throwing darts at a dart board. 

### How it works 
Imagine a round dart board on a square backdrop that’s exactly as wide as the board. Every dart lands at a random spot in the square, but not always on the board. 

![dart board](https://www.i2clipart.com/cliparts/e/d/b/2/clipart-dartboard-256x256-edb2.png)

After enough throws, the share of darts that hit the board is close to the share of the square that the board covers. Multiply that share by the area of the square to estimate the area of the board. With the radius, the formula for the area of a circle then gives an estimate of $$\pi$$. The estimate tends to improve with more darts.

$$A = \pi r^2 \rightarrow  \pi = A/r^2$$
 

I wrote a [small Python script](https://github.com/jacksonrgwalker/pi-dart/blob/main/darts.py) that throws darts (random points) at a board (the unit circle) with a backdrop (a 2×2 square).


```python
import random
random.seed(42) #set seed to get determined results
```

Throw one dart, and it lands in a random spot. 


```python
from darts import Dart

my_dart = Dart.throw() # throws the dart, lands in random spot on the unit square

my_dart
```




    Dart(x=0.2788535969157675, y=-0.9499784895546661)




```python
# distance from the origin to where the dart landed
my_dart.distance_from_origin() 
```




    0.9900598260354908



Or throw many at once.


```python
from darts import DartSet
```


```python
radius = 1 # unit circle
n = 250_000 # lots of darts!
```


```python
%%time 

random_points = DartSet.throw_all(n=n) # throw all the darts! 

# check if the dart landed in the unit circle
within_circle = [dist < radius for dist in random_points.distance_from_origin()] 

# adds up the number of true values, i.e. the ones in the unit circle
darts_in_circle = sum(within_circle) 
#total number of darts thrown (in or out of the circle)
total_darts = len(within_circle) 

# forms a 2x2 box (from -1 to 1 for x and y)
area_of_unit_square = 4 

# this estimates the unit circle area divided by the unit square area
circle_proportion_of_square = darts_in_circle / total_darts 

# we know the unit square area, leaving us with the area of the unit circle
area_of_unit_circle_estimate = circle_proportion_of_square * area_of_unit_square 
```

    Wall time: 549 ms
    

The area of a circle is $$\pi r^2 $$ and the radius here is $$1$$, so the estimated area is also the estimate of $$\pi$$.


```python
pi_estimate = area_of_unit_circle_estimate
print(f'The estimate for pi is {pi_estimate}')
```

    The estimate for pi is 3.140128
    

In this plot of every throw, darts that hit the board are yellow and the rest are purple. 


```python
import matplotlib.pyplot as plt
plt.gca().set_aspect('equal', adjustable='box')
plt.scatter(random_points.x, random_points.y, c = within_circle, s=.005)
plt.show()
```


    
![png](https://raw.githubusercontent.com/jacksonrgwalker/pi-dart/main/output_14_0.png)
    


NumPy makes this much faster.


```python
import numpy as np
```


```python
%%time 

x, y = np.random.uniform(low=0, high=1, size=(2, n))

distance_from_origin = np.sqrt(np.square(x) + np.square(y))

in_unit_circle = distance_from_origin < 1

pi_estimate = in_unit_circle.sum() / len(in_unit_circle) * area_of_unit_square

print(f'The estimate for pi is {pi_estimate}')
```

    The estimate for pi is 3.144608
    Wall time: 5.98 ms
    

This ran about 90 times faster than my pure Python version.
