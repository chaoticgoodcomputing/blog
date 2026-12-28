// A theme as standard.site's records hold one: `site.standard.theme.basic`, four colours that a reader
// may draw a publication in.

interface Rgb {
  $type: "site.standard.theme.color#rgb"
  r: number
  g: number
  b: number
}

export interface BasicTheme {
  $type: "site.standard.theme.basic"
  background: Rgb
  foreground: Rgb
  accent: Rgb
  accentForeground: Rgb
}

function rgb(hex: string): Rgb {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex)
  if (!match) throw new Error(`${JSON.stringify(hex)} is not a colour written #rrggbb`)
  const [r, g, b] = match.slice(1).map((part) => parseInt(part, 16)) as [number, number, number]
  return { $type: "site.standard.theme.color#rgb", r, g, b }
}

// WCAG's relative luminance and contrast.
function luminance({ r, g, b }: Rgb): number {
  const [red, green, blue] = [r, g, b].map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number]
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}
function contrast(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

/** A theme of colours written `#rrggbb`. Text on the accent is the background's colour or the text's, whichever reads better. */
export function basicTheme(colors: { background: string; foreground: string; accent: string }): BasicTheme {
  const [background, foreground, accent] = [rgb(colors.background), rgb(colors.foreground), rgb(colors.accent)]
  const accentForeground = contrast(accent, background) >= contrast(accent, foreground) ? background : foreground
  return { $type: "site.standard.theme.basic", background, foreground, accent, accentForeground }
}
