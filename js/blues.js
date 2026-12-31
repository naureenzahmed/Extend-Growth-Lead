// The shades of blue in the heat maps, from pale to dark. The last four are the blues on extend.ai.
const STOPS = [[0, [243, 248, 254]], [0.15, [221, 235, 252]], [0.4, [176, 207, 246]], [0.8, [18, 82, 161]], [1, [10, 58, 116]]];

// t goes from 0 to 1. Gives the background and a text color that can be read on it.
export function blue(t) {
  const x = Math.max(0, Math.min(1, t));
  const i = Math.max(1, STOPS.findIndex(([at]) => x <= at));
  const [[from, a], [to, b]] = [STOPS[i - 1], STOPS[i]];
  const mix = a.map((c, k) => Math.round(c + ((b[k] - c) * (x - from)) / (to - from)));
  return { bg: `rgb(${mix.join(', ')})`, text: x > 0.63 ? '#fff' : '#1c1917' };
}
