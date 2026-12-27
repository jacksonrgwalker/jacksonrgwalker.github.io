(() => {
  const heading = document.querySelector(".intro .name");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Keep the first pose in the SVG so the heading also works without JavaScript.
  const walkers = Array.from(heading.querySelectorAll(".walker"), walker => {
    const [legs, letter] = walker.children;
    const start = Number(legs.getAttribute("href").replace("#stride-", ""));
    return { legs, letter, start };
  });
  const gus = heading.querySelector(".gus");
  const paws = gus.querySelector(".paws");
  const tail = gus.querySelector(".tail");
  const bounce = [0, 2, 0, -2];
  const wag = [0, 22, 8, -12];
  let timer;

  // Stagger the eight-pose strides and return every letter to its original baseline.
  function draw(frame) {
    for (const { legs, letter, start } of walkers) {
      const step = (frame + start) % 8;
      const dy = bounce[step % 4] - bounce[start % 4];
      legs.setAttribute("href", "#stride-" + step);
      letter.setAttribute("transform", `translate(0 ${dy})`);
    }

    const trot = frame % 4;
    paws.setAttribute("href", "#trot-" + trot);
    gus.setAttribute("transform", `translate(0 ${trot % 2 ? -2 : 0})`);
    tail.setAttribute("transform", `rotate(${wag[trot]} 20 34)`);
  }

  function play() {
    if (timer || motion.matches) return;
    let frame = 0;
    timer = window.setInterval(() => {
      draw(++frame);
      if (frame === 16) {
        clearInterval(timer);
        timer = null;
      }
    }, 90);
  }

  const replay = document.createElement("button");
  replay.type = "button";
  replay.setAttribute("aria-description", "Replay the walk");
  replay.addEventListener("click", play);
  replay.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse") play();
  });

  function updateMotion() {
    if (motion.matches) {
      clearInterval(timer);
      timer = null;
      draw(0);
      replay.replaceWith(...replay.childNodes);
    } else {
      replay.append(...heading.childNodes);
      heading.append(replay);
      play();
    }
  }

  motion.addEventListener("change", updateMotion);
  updateMotion();
})();
