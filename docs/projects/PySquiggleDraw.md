---
tags: ["vectorizing", "pen plotting", "art"]
description: "A Python tool that turns photos into waves a pen plotter can draw."
layout: project
order_index: 8
project_date: "Feb 2022"
pinned: true
art: squiggledraw
---
# SquiggleDraw

My [AxiDraw V3](https://www.youtube.com/watch?v=5492ZjivAQ0&ab_channel=EvilMadScientist) can move a pen across a sheet of paper. A photo of my dog, Gus, is a grid of pixels. How do I turn one into a set of lines the other can draw?

There are [lots of ways](https://docs.drawingbotv3.com/en/latest/pfms.html) to turn a photo into [vector graphics](https://en.wikipedia.org/wiki/Vector_graphics). I went with sine waves. Each row of pixels becomes a single line. In darker areas, the pen makes taller, tighter squiggles, so more ink ends up on the page.

I wrote [SquiggleDraw in Python](https://github.com/jacksonrgwalker/PySquiggleDraw), inspired by [an earlier version](https://github.com/gwygonik/SquiggleDraw) written in [Processing](https://processing.org/). It saves the lines as an [SVG file](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content/Including_vector_graphics_in_HTML) that I can send to the plotter.

```python
from squiggledraw import SquiggleDrawer
```

## A sleeping dog

Here’s the photo of [Gus](/gus) I started with.

<img src="https://github.com/jacksonrgwalker/PySquiggleDraw/blob/main/PySquiggleDraw/gus.jpg?raw=true" alt="Gus asleep with his head on a pillow" width="400"/>


We can use the SquiggleDrawer object to prepare the image before we convert it to vector graphics. Usually, it helps to increase the contrast and downsample the image, as each row of pixels will be turned into a single drawn line, and you don't want *too many* lines.  


```python
squiggle_drawer = SquiggleDrawer()
squiggle_drawer.prep_image(fname='gus.jpg', contrast_cutoff=4, downsample_amount=16)
squiggle_drawer.show_image()
```


    
<img src="/assets/img/PySquiggleDraw/PySquiggleDraw_6_0.png" alt="Downsampled grayscale photo of Gus" width="400"/>
    


Now we can calculate and render the squiggles. The docstring explains how each parameter changes the drawing.


```python
squiggle_drawer.calculate_squiggles(
                    max_wave_num = 5,
                    wave_num_threshold = 1.2,
                    max_amplitude= 2,
                    amp_threshold = 1,
                    resolution = 20,
                    )

squiggle_drawer.render_squiggles( 
                width_in_inches = 8.5,
                height_in_inches = 11,
                border_in_inches = .5,
                line_width = .2,
                rgb=(0, 0, 0),
                )
```

This is what the resulting squiggles look like.


```python
import IPython
IPython.display.SVG(data=squiggle_drawer.svgio.getvalue())
```


<img src="/assets/img/PySquiggleDraw/PySquiggleDraw_10_0.svg" loading="lazy" alt="Portrait of Gus drawn with horizontal waves" width="800"/>





## A portrait of Fourier

<img src="https://github.com/jacksonrgwalker/PySquiggleDraw/blob/main/PySquiggleDraw/fourier.jpg?raw=true" loading="lazy" alt="Portrait of Joseph Fourier" style="width: 400px;"/>


```python
squiggle_drawer = SquiggleDrawer()

squiggle_drawer.prep_image(fname='fourier.jpg', contrast_cutoff=10, downsample_amount=10)

squiggle_drawer.calculate_squiggles(
                    max_wave_num = 5,
                    wave_num_threshold = 3,
                    max_amplitude= 2.5,
                    amp_threshold = 1,
                    resolution = 20,
                    )

squiggle_drawer.render_squiggles( 
                width_in_inches = 8.5,
                height_in_inches = 11,
                border_in_inches = .5,
                line_width = .2,
                rgb=(0, 0, 0),
                )        

IPython.display.SVG(data=squiggle_drawer.svgio.getvalue())

```




    
<img src="/assets/img/PySquiggleDraw/PySquiggleDraw_12_0.svg" loading="lazy" alt="Portrait of Joseph Fourier" width="800"/>
    




```python
squiggle_drawer.save_squiggle_image(fname='fourier_squiggled.svg')
```

### Optimizing

All those squiggles add up. For the web, I use [Scour](https://github.com/scour-project/scour) to reduce the SVG file size.


```python
! scour -i fourier_squiggled.svg -o fourier_squiggled_optimized.svg
```

    Scour processed file "fourier_squiggled.svg" in 4446 ms: 3842833/5940874 bytes new/orig -> 64.7%
    

### Pen Plotting

Here’s the same portrait in ink.

<img src="https://github.com/jacksonrgwalker/PySquiggleDraw/blob/main/PySquiggleDraw/fourier_drawn.jpg?raw=true" loading="lazy" alt="Finished pen plot of Fourier" style="width: 600px;"/>

