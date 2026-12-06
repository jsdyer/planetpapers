// Project two opaque circles on the sky. Distances are in stellar radii.
// Integrate the overlap of the discs as two circular segments.
export function blocked(r, x, impact) {
  const d = Math.hypot(x, impact);
  if (d >= 1 + r) return 0;
  if (d <= Math.abs(1 - r)) return Math.min(1, r * r);
  const segment = (radius, chord) => {
    const angle = Math.acos(Math.max(-1, Math.min(1, chord / radius)));
    return radius * radius * (angle - Math.sin(angle) * Math.cos(angle));
  };
  const chord = (1 - r * r + d * d) / (2 * d);
  const fraction = (segment(1, chord) + segment(r, d - chord)) / Math.PI;
  return Math.max(0, Math.min(1, r * r, fraction));
}

export function percent(fraction) {
  // Keep small dips visible without implying six-decimal precision for large ones.
  const value = fraction * 100;
  const change = Math.min(value,100-value);
  const digits = change >= 1 ? 2 : change >= .01 ? 4 : 6;
  return value.toLocaleString("en-CA", {maximumFractionDigits: digits}) + "%";
}
