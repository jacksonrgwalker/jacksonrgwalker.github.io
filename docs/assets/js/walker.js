// The walking figure in the logo. The five poses below are measured from the
// original drawings in assets/img/logo. The figure swings through them and
// back, and is redrawn from its joints on every screen refresh.

const strideMs = 1000;
const gap = 4; // White space kept around the near side of the body.

const torso = "m 89.356 124.223 c -3.555 -5.5 -4.38 -7.649 -4.383 -11.422 l -.002 -1.849 .692 -3.365 c 1.322 -6.43 2.662 -12.866 3.471 -16.675 .448 -2.107 .802 -3.866 .788 -3.909 0 0 1.905 -13.938 6.855 -18.052 2.67 -2.219 6.909 -2.798 10.25 -1.853 3.447 .976 6.89 3.766 8.005 7.171 1.764 5.383 -2.602 16.231 -4.252 24.281 -1.397 6.811 -4.815 20.243 -4.779 20.305 z";
const arm = "m 93.239 85.978 c -.045 -.134 -12.248 9.289 -12.327 9.519 -.04 .116 -.607 3.347 -1.26 7.179 -2.752 16.138 -3.062 17.801 -3.469 18.608 -1.034 2.048 -3.839 3.024 -6.309 2.194 -2.375 -.797 -3.534 -2.465 -3.534 -5.086 0 -1.227 4.029 -28.166 4.353 -29.108 .545 -1.586 1.423 -2.832 2.592 -3.683 .377 -.274 4.893 -4.071 10.036 -8.438 9.846 -8.361 9.99 -8.474 12.167 -9.524 1.91 -.921 1.897 -.919 7.63 -.961 z";

// Joints are in the torso's coordinates; angles are degrees from straight down,
// positive toward the direction of travel.
const shoulder = [102, 70];
const underarm = [94.6, 77];
const elbow = [76.6, 91.2];
const hand = [71.4, 117.6];
const farShoulder = [104.5, 67.5];
const hip = [97, 119.2];

// Each row holds one value for each of the five poses.
const poses = {
  x: [31.21, 31.21, 31.04, 30.67, 32.26],
  y: [-1.56, -1.56, -2.88, -.01, 2.63],
  headX: [142.74, 142.74, 142.57, 142.2, 143.79],
  headY: [45.98, 45.98, 44.66, 47.52, 50.17],
  arm: [0, -8.01, -43.39, -56.5, -76.02],
  armGap: [0, 2.5, 3.5, 3.5, 3],
  thigh: [31.6, 18.5, -3.8, -11.1, -31.6],
  thighLength: [39, 28.9, 34.7, 33.5, 34.6],
  shin: [32.7, 8.7, -4.4, -37.3, -47.1],
  shinLength: [25.6, 23.8, 24.8, 25.5, 25.1],
  farThigh: [-24.6, -8.3, 16.8, 27.7, 26.9],
  farThighLength: [35.4, 30.8, 32, 31.3, 24],
  farShin: [-35.7, -60.3, 14, 26.3, 37.3],
  farShinLength: [29.5, 32.4, 28.2, 27.5, 35.2],
  // The far arm is hidden behind the body in the third pose.
  farArm: [23.2, 6, -23, -49.1, -57],
  farArmLength: [37.8, 38.1, 36.7, 35.3, 35],
  farForearm: [62, 45.3, 17, -8.9, -16.4],
  farForearmLength: [26.5, 26.5, 26.6, 26.8, 26.9]
};

// A smooth curve through 1-2-3-4-5-4-3-2, so the figure eases at each end.
function blend(row, stride) {
  const at = i => row[4 - Math.abs(4 - (i + 8) % 8)];
  const place = (stride - Math.floor(stride)) * 8;
  const i = Math.floor(place), t = place - i;
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  return b + t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))) / 2;
}

const point = ([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`;

function from([x, y], length, degrees) {
  const angle = degrees * Math.PI / 180;
  return [x + length * Math.sin(angle), y + length * Math.cos(angle)];
}

// The outline around two circles, all drawn clockwise so that overlapping
// pieces of one path join without a seam.
function bone(a, b, startRadius, endRadius) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const angle = Math.atan2(dy, dx);
  const spread = Math.acos((startRadius - endRadius) / Math.hypot(dx, dy));
  const edge = ([x, y], r, turn) => point([x + r * Math.cos(angle + turn), y + r * Math.sin(angle + turn)]);
  const large = spread < Math.PI / 2 ? 1 : 0;
  return `M${edge(a, startRadius, spread)}A${startRadius} ${startRadius} 0 ${large} 1 ${edge(a, startRadius, -spread)}` +
    `L${edge(b, endRadius, -spread)}A${endRadius} ${endRadius} 0 ${1 - large} 1 ${edge(b, endRadius, spread)}Z`;
}

function limb(start, lengths, angles, radii) {
  const middle = from(start, lengths[0], angles[0]);
  const end = from(middle, lengths[1], angles[1]);
  return bone(start, middle, radii[0], radii[1]) + bone(middle, end, radii[1], radii[2]);
}

// The attributes for each part of the figure at a point in the stride (0 to 1).
export function walkerAt(stride) {
  const p = {};
  for (const name in poses) p[name] = blend(poses[name], stride);
  const place = ([x, y]) => [x + p.x, y + p.y];
  const near = `M${point(place([0, 0]))}${torso}` +
    limb(place(hip), [p.thighLength, p.shinLength], [p.thigh, p.shin], [9.1, 7.7, 7.6]);
  // Start the far arm inside the torso so its rounded end stays hidden.
  const farArm = from(place(farShoulder), 10, p.farArm);
  const swing = `translate(${point([p.x, p.y])}) rotate(${p.arm.toFixed(2)} ${point(shoulder)})`;
  const space = Math.max(0, p.armGap);
  return {
    far: {
      d: limb(place(hip), [p.farThighLength, p.farShinLength], [p.farThigh, p.farShin], [7.6, 6.8, 6.3]) +
        limb(farArm, [p.farArmLength - 10, p.farForearmLength], [p.farArm, p.farForearm], [5.6, 5.6, 5.1])
    },
    gap: { d: near, "stroke-width": String(gap * 2) },
    near: { d: near },
    "arm-gap": {
      d: bone(underarm, elbow, +(2 + 1.15 * space).toFixed(2), +(5 + space).toFixed(2)) + bone(elbow, hand, +(5 + space).toFixed(2), +(5 + space).toFixed(2)),
      transform: swing
    },
    // The drawn arm stops at an angle, so round it off into the shoulder.
    arm: { d: arm + bone([99.5, 75.5], [90, 81.2], 5, 5.8), transform: swing },
    head: { cx: p.headX.toFixed(2), cy: p.headY.toFixed(2) }
  };
}

function start(logo) {
  const parts = [...logo.querySelectorAll("[data-part]")];
  const draw = stride => {
    const figure = walkerAt(stride);
    for (const part of parts) {
      for (const [name, value] of Object.entries(figure[part.dataset.part])) part.setAttribute(name, value);
    }
  };

  let began = null;
  let strides = 1; // Walk one stride when the page opens.
  let hovering = false;

  const step = now => {
    began ??= now;
    const walked = Math.max(0, now - began) / strideMs;
    // Finish the current stride before standing still.
    if (hovering) strides = Math.floor(walked) + 1;
    if (walked >= strides) {
      began = null;
      draw(0);
      return;
    }
    draw(walked);
    requestAnimationFrame(step);
  };

  logo.addEventListener("pointerenter", () => {
    hovering = true;
    if (began === null) {
      strides = 1;
      requestAnimationFrame(step);
    }
  });
  logo.addEventListener("pointerleave", () => { hovering = false; });
  requestAnimationFrame(step);
}

if (typeof document !== "undefined" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const logo = document.getElementById("logo");
  if (logo) start(logo);
}
