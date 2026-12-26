// Draws my GitHub contributions as weather. One drop is one contribution.
// node forecast.mjs <folder>, with GITHUB_TOKEN set. The folder keeps what was
// said, so a forecast can't change once its day has started.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const folder = process.argv[2];
const DAY = 86_400_000;
const shift = (date, days) =>
  new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
}).format(new Date());
const tomorrow = shift(today, 1);

const response = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}` },
  body: JSON.stringify({
    query: `{ user(login: "jeetsh4h") { contributionsCollection { contributionCalendar {
      weeks { contributionDays { date contributionCount } } } } } }`,
  }),
});
const { data, errors } = await response.json();
if (!data?.user) throw new Error(JSON.stringify(errors ?? response.status));
const days = data.user.contributionsCollection.contributionCalendar.weeks
  .flatMap((week) => week.contributionDays)
  .filter(({ date }) => date <= today);
const got = new Map(days.map((day) => [day.date, day.contributionCount]));

/** Recent days count more, and one huge day doesn't drag it up too far. */
function forecast(date) {
  const past = days
    .filter((day) => day.date < date)
    .slice(-60)
    .map((day) => Math.log1p(day.contributionCount));
  return Math.round(Math.expm1(past.reduce((so, day) => 0.8 * so + 0.2 * day)));
}

const file = `${folder}/said.json`;
const before = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
const shown = [-3, -2, -1, 0, 1].map((away) => {
  const date = shift(today, away);
  const said = date === tomorrow ? undefined : before[date];
  return { date, said: said ?? forecast(date), got: got.get(date) ?? 0 };
});
writeFileSync(
  file,
  JSON.stringify(Object.fromEntries(shown.map((day) => [day.date, day.said]))),
);
console.log(shown);

const CLOUD = [
  "......cccccc........",
  "....cccccccccc.cc...",
  "...ccccccccccccccc..",
  ".cccccccccccccccccc.",
  "cccccccccccccccccccc",
  "cccccccccccccccccccc",
  ".uuuuuuuuuuuuuuuuuu.",
];
const SUN = [
  "....ssss....",
  "..ssssssss..",
  ".ssssssssss.",
  ".ssssssssss.",
  "ssssssssssss",
  "ssssssssssss",
  "ssssssssssss",
  "ssssssssssss",
  ".ssssssssss.",
  ".ssssssssss.",
  "..ssssssss..",
  "....ssss....",
];
const UMBRELLA = [
  ".......p.......",
  "....ppppppp....",
  "..ppppppppppp..",
  ".ppppppppppppp.",
  "ppppppppppppppp",
  "p..pp..h..pp..p",
  ".......h.......",
  ".......h.......",
  ".......h.......",
  ".......h.......",
  ".......h.......",
];
const CAT = [
  ".......mm...mm....",
  ".......mm...mm....",
  ".......mmmmmmm....",
  ".......mmmmmmm....",
  ".......mmmmmmm....",
  ".......mmmmmmm....",
  ".......mmmmmmm....",
  ".......mmmmmmm....",
  "......mmmmmmm.....",
  "......mmmmmmm.....",
  "....mmmmmnmmn.....",
  "....mmmmmnmmn.....",
  ".mmmmmmmmnmmn.....",
  ".mmmmmmmmnmmn.....",
];

// Catppuccin, near enough.
const THEMES = {
  dark: {
    text: "#f0f6fc",
    soft: "#9198a1",
    rain: "#8aadf4",
    c: "#6e6a8f",
    u: "#54506f",
    s: "#eed49f",
    p: "#f5bde6",
    h: "#f5bde6",
    m: "#c6a0f6",
    n: "#9279ba",
  },
  light: {
    text: "#1f2328",
    soft: "#59636e",
    rain: "#5b8def",
    c: "#b9a7e0",
    u: "#9d87d1",
    s: "#ffd970",
    p: "#ea76cb",
    h: "#a72c84",
    m: "#8839ef",
    n: "#a974f1",
  },
};

const COLUMN = 44;
const WIDTH = COLUMN * shown.length;
const GROUND = 72;
const RAIN = 19;

const box = (fill, x, y, w = 1, h = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
const draw = (rows, x, y, colours) =>
  rows
    .flatMap((row, i) =>
      [...row.matchAll(/([a-z])\1*/g)].map((run) =>
        box(colours[run[1]], x + run.index, y + i, run[0].length),
      ),
    )
    .join("");

let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** One place per drop, so they can be counted. Holds 160, and my record is 143. */
function drops(count, colour, middle) {
  const heavy = count > 96;
  const [across, down, tall, gap] = heavy ? [10, 16, 2, 3] : [8, 12, 3, 4];
  return Array.from({ length: across * down }, (_, i) => [random(), i])
    .sort(([a], [b]) => a - b)
    .slice(0, count)
    .map(([, i]) => {
      const x = i % across;
      const y = Math.floor(i / across);
      return heavy
        ? box(colour, middle - 10 + x * 2 + (y % 2), 20 + y * gap, 1, tall)
        : box(
            colour,
            middle - 9 + x * 2 + (x > 3 ? 2 : 0) + (y % 2),
            20 + y * gap + (x % 2) * 2,
            1,
            tall,
          );
    })
    .join("");
}

/** Light rain that stops at the umbrella. */
const drizzle = (count, colour, middle) =>
  Array.from({ length: count }, (_, i) =>
    box(colour, middle - 8 + ((i * 7) % 17), 22 + ((i * 9) % 23), 1, 3),
  ).join("");

for (const [theme, colours] of Object.entries(THEMES)) {
  const text = (x, line, words, fill, bold = "") =>
    `<text x="${x}" y="${GROUND + 1 + line * 10}" fill="${fill}"${bold}>${words}</text>`;

  const columns = shown.map((day, i) => {
    const middle = i * COLUMN + COLUMN / 2;
    const next = day.date === tomorrow;
    const count = next ? day.said : day.got;
    let sky = draw(SUN, middle - 6, 10, colours);
    if (count > 0) {
      const height = next ? 28 : GROUND - RAIN;
      const fall = next ? 28 : 48;
      const rain = (next ? drizzle : drops)(count, colours.rain, middle);
      const puddle = Math.min(34, 8 + count);
      sky =
        `<svg x="${middle - 12}" y="${RAIN}" width="26" height="${height}" viewBox="${middle - 12} ${RAIN} 26 ${height}">` +
        `<g class="rain" style="--wait:${(i * 0.17).toFixed(2)}s;--fall:${fall}px">${rain}<g transform="translate(0 ${-fall})">${rain}</g></g></svg>` +
        draw(CLOUD, middle - 10, 13, colours) +
        (next
          ? ""
          : box(colours.rain, middle - Math.round(puddle / 2), GROUND, puddle));
    }
    if (next) {
      sky += draw(UMBRELLA, middle - 6, 48, colours);
      sky += draw(CAT, middle - 9, GROUND - CAT.length, colours);
    }
    const name = next
      ? "tomorrow"
      : day.date === today
        ? "today"
        : new Date(day.date)
            .toLocaleDateString("en", { weekday: "short", timeZone: "UTC" })
            .toLowerCase();
    return (
      sky +
      text(middle, 1, name, colours.soft) +
      text(middle, 2, `said ${day.said}`, next ? colours.text : colours.soft) +
      (next
        ? ""
        : text(middle, 3, `got ${day.got}`, colours.text, ' font-weight="700"'))
    );
  });

  writeFileSync(
    `${folder}/${theme}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 6 ${WIDTH} 100" width="${WIDTH * 3}" height="300">` +
      `<style>text{font:7px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;text-anchor:middle}rect{shape-rendering:crispEdges}` +
      `@media(prefers-reduced-motion:no-preference){.rain{animation:fall 1.1s var(--wait) steps(12) 8}}@keyframes fall{to{transform:translateY(var(--fall))}}</style>` +
      `${box(colours.m, 0, GROUND + 1, WIDTH)}${columns.join("")}</svg>\n`,
  );
}
