// Paper changes continuously at dusk. Blending light and dark type at the same rate makes it
// disappear halfway through. Select each ink separately against the colour of the paper.
function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const c = Math.floor(v) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function paperInk(paper) {
  const bg = luminance(paper) + 0.05;
  const dark = 1.05 / bg > bg / 0.05;
  const choose = (light, deep) => {
    const hex = dark ? light : deep;
    const fg = luminance(hex.match(/../g).map((v) => parseInt(v, 16))) + 0.05;
    if (Math.max(bg / fg, fg / bg) >= 4.5) return '#' + hex;
    return dark ? '#ffffff' : '#000000';
  };
  return { dark, ink: choose('e7e2d7', '1f1e1c'), sub: choose('c1bbb0', '57534d'), accent: choose('f38a72', '9d3326') };
}
