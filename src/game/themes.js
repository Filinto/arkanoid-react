// Atmospheric themes, one per level. Each theme drives the background renderer,
// lighting palette, and particle ambience. Backgrounds are painted procedurally
// on canvas — no image assets.

export const THEMES = [
  {
    name: 'MOSS GROVE',
    tagline: 'Luminous leaves beneath evening boughs',
    kind: 'forest',
    palette: {
      skyTop: '#081a13',
      skyMid: '#103529',
      skyBottom: '#0a2314',
      accent: '#7ab78c',
      accent2: '#b7e4b5',
      floor: '#0c1c11',
      fog: 'rgba(40, 90, 60, 0.26)',
    },
    hasStars: true,
    hasClouds: true,
    hasCity: true,
    ambient: { type: 'sparkles', color: '#a5f0ad', rate: 0.3 },
  },
  {
    name: 'PETAL GLEN',
    tagline: 'Soft blossoms glowing at dusk',
    kind: 'flower',
    palette: {
      skyTop: '#171a24',
      skyMid: '#2b2740',
      skyBottom: '#291f36',
      accent: '#df92d4',
      accent2: '#f3c2f0',
      floor: '#1d1625',
      fog: 'rgba(120, 85, 125, 0.22)',
    },
    hasStars: true,
    hasClouds: true,
    hasCorona: true,
    ambient: { type: 'sparkles', color: '#ffc8ff', rate: 0.4 },
  },
  {
    name: 'SILVER FEN',
    tagline: 'Mist, reeds, and moonlit shimmer',
    kind: 'swamp',
    palette: {
      skyTop: '#091922',
      skyMid: '#12303a',
      skyBottom: '#0d262d',
      accent: '#84c2a3',
      accent2: '#aad8c5',
      floor: '#0c1b1f',
      fog: 'rgba(75, 115, 105, 0.26)',
    },
    hasStars: true,
    hasClouds: true,
    hasRain: true,
    ambient: { type: 'dust', color: '#a8e3d0', rate: 0.28 },
  },
  {
    name: 'LUMEN CANOPY',
    tagline: 'Bioluminescent wonders above the leaves',
    kind: 'canopy',
    palette: {
      skyTop: '#071826',
      skyMid: '#12405a',
      skyBottom: '#08506a',
      accent: '#91d7f5',
      accent2: '#b6f1ff',
      floor: '#0a1f28',
      fog: 'rgba(70, 130, 150, 0.2)',
    },
    hasStars: true,
    hasAurora: true,
    hasClouds: true,
    ambient: { type: 'sparkles', color: '#b3ffdc', rate: 0.45 },
  },
  {
    name: 'SHADOW WILLOW',
    tagline: 'Deep roots and hidden runes',
    kind: 'willow',
    palette: {
      skyTop: '#08141c',
      skyMid: '#122729',
      skyBottom: '#081d21',
      accent: '#6a9f82',
      accent2: '#5eb78f',
      floor: '#09191d',
      fog: 'rgba(35, 90, 75, 0.22)',
    },
    hasStars: true,
    hasCity: true,
    hasFog: true,
    ambient: { type: 'sparkles', color: '#8be3bf', rate: 0.34 },
  },
  {
    name: 'RUNE COURT',
    tagline: 'Ancient stones braided in vines',
    kind: 'ruins',
    palette: {
      skyTop: '#111827',
      skyMid: '#1e2f39',
      skyBottom: '#13262f',
      accent: '#8fb88b',
      accent2: '#d6e6aa',
      floor: '#111a1c',
      fog: 'rgba(70, 95, 80, 0.22)',
    },
    hasStars: true,
    hasCorona: true,
    hasCity: true,
    ambient: { type: 'sparkles', color: '#d6f7b8', rate: 0.3 },
  },
  {
    name: 'FROST BLOOM',
    tagline: 'Icy petals in the moon glow',
    kind: 'frost',
    palette: {
      skyTop: '#081f2b',
      skyMid: '#112a38',
      skyBottom: '#0d2a39',
      accent: '#9fd6e0',
      accent2: '#c9ebf2',
      floor: '#0b1622',
      fog: 'rgba(90, 135, 150, 0.22)',
    },
    hasStars: true,
    hasAurora: true,
    hasEmbers: true,
    ambient: { type: 'snow', color: '#c3f4ff', rate: 0.42 },
  },
  {
    name: 'STARFALL VALE',
    tagline: 'Glowing spores drift through the glade',
    kind: 'vale',
    palette: {
      skyTop: '#071820',
      skyMid: '#0c2a3a',
      skyBottom: '#062633',
      accent: '#b6e2c7',
      accent2: '#d8f5d7',
      floor: '#091f23',
      fog: 'rgba(80, 110, 95, 0.22)',
    },
    hasStars: true,
    hasClouds: true,
    hasStormClouds: false,
    ambient: { type: 'sparkles', color: '#d4ffd9', rate: 0.48 },
  },
];

export function themeForLevel(levelIndex) {
  return THEMES[levelIndex % THEMES.length];
}

// Time-of-day tint: returns a rgba overlay that shifts based on real clock.
export function timeOfDay(date = new Date()) {
  const h = date.getHours() + date.getMinutes() / 60;
  // Segments: night, dawn, day, dusk
  if (h < 5) return { name: 'NIGHT', tint: 'rgba(12, 10, 40, 0.28)', greeting: 'GOOD NIGHT, WANDERER' };
  if (h < 8) return { name: 'DAWN', tint: 'rgba(215, 130, 90, 0.16)', greeting: 'DAWN AWAKENS' };
  if (h < 12) return { name: 'MORNING', tint: 'rgba(220, 235, 200, 0.08)', greeting: 'GOOD MORNING, WANDERER' };
  if (h < 17) return { name: 'DAY', tint: 'rgba(170, 210, 180, 0.06)', greeting: 'GOOD AFTERNOON, WANDERER' };
  if (h < 20) return { name: 'DUSK', tint: 'rgba(255, 140, 120, 0.14)', greeting: 'GOOD EVENING, WANDERER' };
  return { name: 'NIGHT', tint: 'rgba(12, 10, 40, 0.28)', greeting: 'GOOD NIGHT, WANDERER' };
}
