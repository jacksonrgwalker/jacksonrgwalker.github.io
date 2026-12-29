---
tags: ["monte carlo", "statistics", "simulation"]
description: "A Monte Carlo estimate of e from sums of random numbers."
layout: project
order_index: 7
title: Estimating Euler’s number
project_date: "Feb 2022"
---
# Estimating $$e = 2.71828...$$

[GitHub](https://github.com/jacksonrgwalker/estimating-e)

After [estimating π](/projects/estimating-pi), I used the same [Monte Carlo method](https://en.wikipedia.org/wiki/Monte_Carlo_method) to approximate [$$e$$, Euler's number](https://en.wikipedia.org/wiki/E_(mathematical_constant)). 


The commonly known infinite series expansion for $$e$$ is

$$
e = \sum^{\infty}_{n=0} \frac{1}{n!} = 1 + \frac{1}{1} + \frac{1}{1 \cdot 2} + \frac{1}{1 \cdot 2 \cdot 3} + ...
$$

Adding up those terms would approximate $$e$$ without any random sampling. The Monte Carlo version uses a [lesser-known method](https://www.jstor.org/stable/2685243?seq=1#page_scan_tab_contents) to estimate $$e$$. 


If you take the *sum* of independent [uniform random variables](https://en.wikipedia.org/wiki/Continuous_uniform_distribution) until it passes 1, the number of values you added is also a random variable. Call it $$ξ$$ (the Greek letter xi). Its expected value is $$e$$. For a fixed number of values, the sum follows the [Irwin–Hall distribution](https://en.wikipedia.org/wiki/Irwin%E2%80%93Hall_distribution). 


$$
U_0, U_1,... , U_n \stackrel{iid}{\sim} \text{Uniform}(0, 1)
$$

$$
ξ = \text{min}\{n | U_0 + U_1 + ... + U_n > 1 \}
$$

$$
\Rightarrow \mathbb{E}[ξ] = e
$$

[The proof of the expected value](https://gwr3n.github.io/notes/Rossi_stochastic_e_2020.pdf) uses the infinite series representation from above. 

Here is $$ξ$$ in Python, with a method to estimate its expected value.  


```python
import numpy as np
import matplotlib.pyplot as plt
```


```python
class Xi:


    def __init__(self):
        """
        A custom random variable class for ξ (Xi), described below. 
        
        Random Variable Description:
        ----------------------------
        U1, U2,...  iid~ Uniform(0, 1)

        Xn = U1 + U2 + ... + Un

        ξ ~ minimum value of n such that Xn > 1

        Used to show that E[ξ] = e (Euler's number)
        """
        
        # Initialize the random number generator with seed
        self.rng = np.random.default_rng(seed=42)

    def observe(self):
        """
        Instantiates the random variable once, returning the value. 
        """

        num_of_uniform_rv = 0
        sum_of_uniform_rv = 0

        # Loop until we get get enough uniform random variables to sum up to > 1
        while sum_of_uniform_rv <= 1:

            num_of_uniform_rv += 1
            sum_of_uniform_rv += self.rng.uniform()

        # The number of times the loop was executed is the random variable Xi
        return num_of_uniform_rv

    def estimate_expected_value(self, n=100):
        """
        Instantiates the random variable n times, returning the mean.
        """

        # Observe a list of random variables ~ Xi
        observed_values = [self.observe() for _ in range(n)]
        
        # Return the mean
        return sum(observed_values) / n

```


```python
ξ = Xi()
ξ.observe()
```




    2



This time, it took two random numbers to pass 1.


```python
ξ.estimate_expected_value(n=1000000)
```




    2.718614



With $$n=1,000,000$$ observations, the estimate is close to the actual value of $$e = 2.71828...$$

The next chart shows how the estimate changes with the number of observations.


```python
x = list(range(1, 1000))
y = [ξ.estimate_expected_value(n=n) for n in x]
```


```python
plt.figure(figsize=(10, 5))
plt.plot(x, y, label='estimate', color='lightblue')
plt.axhline(y=np.e, color='r', linestyle='--', label='target', c='green', linewidth=3)
plt.legend()
plt.xlabel('Number of Observations', fontsize=18)
plt.ylabel('Estimate', fontsize=16);
```


    
![png](https://github.com/jacksonrgwalker/estimating-e/blob/main/Estimating%20e_files/Estimating%20e_9_0.png?raw=true)
    


The dashed green line is the target value, $$e$$. The estimates tend to get closer to it as the number of observations increases.


```python
error = abs(np.array(y) - np.e)

plt.figure(figsize=(10, 5))
plt.plot(x, error, label='error', color='red')
plt.axhline(y=0, color='r', linestyle='--', label='target', c='green', linewidth=3)
plt.legend()
plt.xlabel('Number of Observations', fontsize=18)
plt.ylabel('Error', fontsize=16);

```


    
![png](https://github.com/jacksonrgwalker/estimating-e/blob/main/Estimating%20e_files/Estimating%20e_11_0.png?raw=true)
    


This chart shows the absolute error instead.


```python
kernel_size = 15
kernel = np.ones(kernel_size) / kernel_size
rolling_mean_error = np.convolve(error, kernel, mode='same')

plt.figure(figsize=(10, 5))
plt.plot(x, rolling_mean_error, label='error', color='red')
plt.axhline(y=0, color='r', linestyle='--', label='target', c='green', linewidth=3)
plt.legend()
plt.xlabel('Number of Observations', fontsize=18)
plt.ylabel('Error (Rolling Mean)', fontsize=16);

```


    
![png](https://github.com/jacksonrgwalker/estimating-e/blob/main/Estimating%20e_files/Estimating%20e_13_0.png?raw=true)
    


A rolling mean smooths out the noise and makes the downward trend in the error easier to see.
