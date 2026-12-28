import { snapshot } from "./simulation.js";

const colors = ["#de6960", "#6ba3dc", "#78baa0", "#af92d4", "#f39556", "#6380ac", "#f092ac", "#67acbe"];
const hair = ["#32272a", "#b05b32", "#4a3635", "#e9b661", "#d5cbc1"];
const skin = ["#e9a775", "#97583c", "#f5c6a0", "#ba7652"];
const ink = "#262b2b";
const xAt = (lane, n) => (lane + .5) * 500 / n;

function counter(lane, n) {
  return `<g transform="translate(${xAt(lane, n)} 0)" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round">
    <ellipse cx="0" cy="73" rx="46" ry="6" fill="#30342d" opacity=".12" stroke="none"/>
    <g transform="translate(12 24)">
      <rect x="-15" y="6" width="30" height="22" rx="9" fill="var(--lane)"/>
      <path d="M-7 8l7 8 7-8" fill="#fff"/>
      <circle r="11.7" fill="${skin[(lane+2)%skin.length]}"/>
      <path d="M-12 -2Q-14-14 1-14Q14-14 12-2L4-8Q-1-3-12-2Z" fill="${hair[lane]}"/>
      <path d="M-4 0v1m8-1v1m-6 4q2 2 4 0" stroke-linecap="round" fill="none"/>
    </g>
    <rect x="-41" y="37" width="82" height="37" rx="5" fill="var(--lane)"/>
    <rect x="-41" y="34" width="82" height="27" rx="5" fill="#fffdf4"/>
    <rect x="-35" y="39" width="41" height="17" rx="3" fill="#535a5d"/>
    <path d="M-29 41v13m9-13v13m9-13v13m9-13v13" stroke="#777e7c"/>
    <path d="M15 45v7h11v-7" fill="#888d8b"/>
    <rect x="9" y="33" width="24" height="14" rx="2" fill="#3f4749"/>
    <path d="M14 40h6m4 0h3" stroke="#cbf1c2" stroke-linecap="round"/>
    <path d="M-26 35V17"/>
    <rect class="lamp" x="-37" y="7" width="22" height="21" rx="4" fill="#fffdf4"/>
    <text x="-26" y="23" font-size="15" font-weight="800" fill="${ink}" text-anchor="middle" stroke="none">${lane+1}</text>
    <rect x="-34" y="65" width="68" height="4" rx="2" stroke="none" fill="#15191a" opacity=".32"/>
    <rect class="progress" x="-34" y="65" width="0" height="4" rx="2" fill="#fff" stroke="none"/>
  </g>`;
}

// A shopper's outfit follows them between layouts even when they change places.
function figure(id) {
  const you = id === "you";
  const i = you ? 0 : id;
  const shirt = you ? "#fcc82f" : colors[i % colors.length];
  const head = skin[(i * 3 + Math.floor(i / 4)) % skin.length];
  const shade = hair[(i * 7 + 2) % hair.length];
  return `<g stroke="${ink}" stroke-width="1.65" stroke-linejoin="round">
    <ellipse cy="18" rx="18" ry="4" stroke="none" fill="#30342d" opacity=".16"/>
    <path d="M-8 6v11q4 3 6 0l2-9 2 9q3 3 6 0V6" fill="#465664"/>
    <rect x="-13" y="-6" width="26" height="19" rx="7" fill="${shirt}"/>
    <path d="M-9 4v6m18-6v6" fill="none"/>
    <circle cx="-13" cy="8" r="3.2" fill="${head}"/>
    <circle cx="13" cy="8" r="3.2" fill="${head}"/>
    <circle cy="-9" r="11" fill="${head}"/>
    <path d="M-11-6Q-14-19-3-21Q13-23 11-6L6-2H-6Z" fill="${shade}"/>
    ${i % 4 === 1 ? `<circle cx="1" cy="-19" r="5" fill="${shade}"/>` : ""}
    ${i % 4 === 2 ? `<path d="M-12-11Q-9-27 4-21Q12-19 12-11Z" fill="${shirt}"/>` : ""}
    <g transform="translate(17 12)">
      <path d="M-6 1Q-7-7-1-3Q3-11 5-8L2 1" fill="#77b65d"/>
      <path d="M3 0l3-9q4-5 4 1L8 1" fill="#f2b863"/>
      <path d="M-8-1H9L7 7H-6Z" fill="#fff6df"/>
      <path d="M-3 1v3m4-3v3m4-3v3" stroke-width="1.1"/>
    </g>
    ${you ? `<rect x="-21" y="8" width="42" height="19" rx="8" fill="#fcc82f"/>
    <text y="22" font-size="13" text-anchor="middle" font-weight="900" stroke="none" fill="${ink}">YOU</text>` : ""}
  </g>`;
}

function guide(shared, n) {
  const paths = Array.from({length: n}, (_, i) => {
    const x = xAt(i,n);
    return shared ? `M250 155 Q250 128 ${x} 116` : `M${x} 276V116`;
  });
  if (shared) paths.push("M495 235 H65 Q11 235 29 178 Q36 155 62 155 H250");
  const rail = shared ? `<path d="M64 195H278" stroke="var(--lane)" stroke-width="4"/>
    ${[64,171,278].map(x=>`<circle cx="${x}" cy="196" r="5" stroke="${ink}" stroke-width="1.5" fill="#f9faf5"/>`).join("")}
    <path d="m339 226 -10 9 10 9m17-18-10 9 10 9" fill="none" stroke="var(--lane)" stroke-width="4" opacity=".52"/>`
    : "";
  return `<path d="${paths.join(" ")}" stroke="var(--lane)" opacity=".4" stroke-width="2.5" stroke-dasharray="5 6" fill="none"/>
    ${rail}`;
}

function position(shared, lane, n, index) {
  if (!shared) return [xAt(lane,n), 146 + index * 49];
  if (index < 5) return [250 - index * 53, 155];
  return [38 + (index - 5) * 53, 235];
}

const ns = "http://www.w3.org/2000/svg";
export function createStore(kind) {
  const container = document.querySelector(".store." + kind);
  const svg = container.querySelector(".floor");
  const now = container.querySelector(".now");
  const shared = kind === "shared";
  let n, counters, people, extra;
  const sprites = new Map();

  function setup(cashiers) {
    n = cashiers;
    sprites.clear();
    svg.innerHTML = `
      <defs>
        <pattern id="tile-${kind}" width="36" height="36" patternUnits="userSpaceOnUse">
          <path d="M0 36V0H36" fill="none" stroke="var(--lane)" stroke-opacity=".12"/>
        </pattern>
      </defs>
      <rect width="500" height="272" fill="url(#tile-${kind})"/>
      ${guide(shared, n)}
      ${Array.from({length:n}, (_,i)=>counter(i,n)).join("")}
      <g class="people"></g><g class="extra"></g>`;
    people = svg.querySelector(".people");
    extra = svg.querySelector(".extra");
    counters = [...svg.querySelectorAll(".progress")].map((bar,i)=>({
      bar, lamp: svg.querySelectorAll(".lamp")[i]
    }));
  }

  function paint(visits, time, cashiers, animate) {
    if (cashiers !== n) setup(cashiers);
    const { serving, waiting } = snapshot(visits, time);
    const visible = new Set();
    const active = new Map(serving.map(v => [v.lane, v]));
    function place(id, [x,y]) {
      let person = sprites.get(id);
      if (!person) {
        person = document.createElementNS(ns, "g");
        person.innerHTML = figure(id);
        people.append(person);
        sprites.set(id, person);
      }
      person.classList.toggle("moving", animate);
      person.style.transform = `translate(${x}px,${y}px)`;
      visible.add(id);
    }
    for (const [i,{bar,lamp}] of counters.entries()) {
      const visit = active.get(i);
      lamp.setAttribute("fill", visit ? "#fffdf4" : "#a6ed9b");
      bar.setAttribute("width", visit ? 68 * (time - visit.start) / visit.service : 0);
      if (visit) place(visit.id, [xAt(i,n), 94]);
    }

    const lines = Array.from({length: shared ? 1 : n}, () => []);
    for (const visit of waiting) lines[shared ? 0 : visit.lane].push(visit.id);
    const limit = shared ? 13 : 3;
    let overflow = "";
    lines.forEach((line, lane) => {
      line.slice(0,limit).forEach((id,i) => place(id, position(shared,lane,n,i)));
      if (line.length > limit) {
        const [x,y] = position(shared,lane,n,limit-1);
        const you = line.indexOf("you") >= limit;
        overflow += `<g transform="translate(${x + 28} ${y - 11})">
          <rect x="-19" y="-11" width="38" height="22" rx="9" fill="${you ? "#fcc82f" : ink}"/>
          <text text-anchor="middle" y="5" font-weight="750" fill="${you ? ink : "#fff"}" font-size="14">+${line.length-limit}</text>
        </g>`;
      }
    });
    if (overflow !== extra.dataset.value) {
      extra.innerHTML = overflow;
      extra.dataset.value = overflow;
    }
    for (const [id,sprite] of sprites) {
      if (!visible.has(id)) {
        sprites.delete(id);
        sprite.remove();
      }
    }
    const yours = lines.find(line => line.includes("you"));
    let label = `${waiting.length} waiting · ${serving.length} checking out`;
    if (yours) label = `You’re #${yours.indexOf("you")+1} in line`;
    if (serving.some(v => v.id === "you")) label = "You’re checking out";
    if (now.textContent !== label) now.textContent = label;
  }
  return { paint, metric: container.querySelector(".metric"), value: container.querySelector("strong") };
}
