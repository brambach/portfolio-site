export const afternoon = .38;
const clamp = (t: number) => Math.max(0, Math.min(t, 1));
const smooth = (t: number) => clamp(t)**2 * (3 - 2*clamp(t));

export function daylight(sun: number) {
  const late = smooth((sun - afternoon)/.34);
  const night = smooth((sun - .72)/.15);
  const dawn = smooth((afternoon - sun)/afternoon);
  const angle = (sun - .55) * 2.9;
  const length = 20 + 17*dawn + 29*late - 21*night;
  const dx = -Math.sin(angle)*length;
  const dy = Math.cos(angle)*length;
  const blur = 26 + 11*dawn + 22*late;
  return { dx, dy, blur, night, dawn };
}
