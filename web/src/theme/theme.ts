import { createTheme } from '@mui/material/styles'
import { ptBR } from '@mui/material/locale'
import type { CSSProperties } from 'react'

type BrandColours = { main: string; contrastText: string }

/** A colour of the drawings of the public pages: `glow` for a soft shape, `main` for a text or a mark on a light surface. */
type Accent = { glow: string; main: string }
export type AccentName = 'blue' | 'violet' | 'cyan' | 'orange' | 'black'
export type ChartTone = 'blue' | 'teal' | 'purple' | 'orange' | 'sky' | 'grey'

declare module '@mui/material/styles' {
  interface CssThemeVariables {
    enabled: true
  }
  interface PaletteColor {
    /** The pale background behind a text in the colour, such as a status tag. */
    soft: string
  }
  interface SimplePaletteColorOptions {
    soft?: string
  }
  interface Palette {
    /** The menu: the dark column on the side, or the bar at the bottom of a phone. */
    rail: { main: string; contrastText: string; soft: string; glow: string }
    /** The brand colours used by the WhatsApp contact button. */
    whatsapp: BrandColours
    /** A state that was not judged, such as a month with nothing to measure. */
    idle: string
    accent: Record<AccentName, Accent>
    /** The colours that tell the parts of a chart apart; they name a part and never say how it stands. */
    chart: Record<ChartTone, string>
  }
  interface PaletteOptions {
    chart?: Record<ChartTone, string>
    whatsapp?: BrandColours
    idle?: string
    accent?: Record<AccentName, Accent>
    rail?: { main: string; contrastText: string; soft: string; muted: string; line: string; glow: string }
  }
  interface TypeBackground {
    /** A step above the paper: the head of a table, a count beside a name. */
    raised: string
  }
  interface TypographyVariants {
    poster: CSSProperties
    hero: CSSProperties
    display: CSSProperties
    headline: CSSProperties
    heading: CSSProperties
    title: CSSProperties
  }
  interface TypographyVariantsOptions {
    poster?: CSSProperties
    hero?: CSSProperties
    display?: CSSProperties
    headline?: CSSProperties
    heading?: CSSProperties
    title?: CSSProperties
  }
}

declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides {
    poster: true
    hero: true
    display: true
    headline: true
    heading: true
    title: true
  }
}

const display = "'Space Grotesk Variable', 'Segoe UI', system-ui, sans-serif"
const body = "'Inter Variable', 'Segoe UI', system-ui, sans-serif"
const whatsapp = { main: '#25D366', contrastText: '#FFFFFF' }
// The colours of Pampa Devs, and orange for the skin and hair of the drawn people. The public pages are always light, so these are the same in both schemes.
const accent: Record<AccentName, Accent> = {
  blue: { glow: '#6b86ff', main: '#3c5efe' },
  violet: { glow: '#98a6ff', main: '#374dbc' },
  cyan: { glow: '#7dd3fc', main: '#0b6e80' },
  orange: { glow: '#ff8a4c', main: '#b93a0b' },
  black: { glow: '#343434', main: '#222222' },
}

/**
 * The look of the site: the colours of the light and dark schemes, the fonts, the sizes of text and the corners.
 * @remarks Status colours keep the meaning people expect: green is right, yellow is attention, red is failure.
 * The brand colour (primary) is never a status.
 */
export const theme = createTheme(
  {
    cssVariables: { colorSchemeSelector: 'data-theme' },
    colorSchemes: {
      light: {
        palette: {
          primary: { main: '#3c5efe', dark: '#2f49cc', contrastText: '#ffffff', soft: '#eef1ff' },
          success: { main: '#177a45', soft: '#e1f4e9' },
          warning: { main: '#d99a00', dark: '#7a5200', soft: '#fdf0cc' },
          error: { main: '#b8281f', soft: '#fde7e4' },
          background: { default: '#f6f7fa', paper: '#ffffff', raised: '#eceef4' },
          text: { primary: '#141b26', secondary: '#5a6270' },
          divider: '#dfe2ea',
          rail: { main: '#111111', contrastText: '#f2f4f8', soft: '#262b3d', muted: '#a3b0c4', line: '#30333b', glow: '#f7b994' },
          idle: '#c5cbdc',
          // Told apart by people with the common kinds of colour blindness, on the white of a card.
          chart: { blue: '#3c5efe', teal: '#12a08a', purple: '#8a3fc4', orange: '#c96a00', sky: '#2b8fd6', grey: '#5a6270' },
          whatsapp,
          accent,
        },
      },
      dark: {
        palette: {
          // The blue of action is lighter here, to be read over the dark surfaces.
          primary: { main: '#98a9ff', dark: '#b7c3ff', contrastText: '#0b1233', soft: '#1f2647' },
          success: { main: '#4fd39a', soft: '#12352a' },
          warning: { main: '#e9b020', dark: '#f2c14e', soft: '#3a3013' },
          error: { main: '#ff9a90', soft: '#45201f' },
          background: { default: '#101114', paper: '#191b21', raised: '#23262e' },
          text: { primary: '#f1f2f5', secondary: '#b0b5c0' },
          divider: '#30333b',
          rail: { main: '#08090b', contrastText: '#f1f2f5', soft: '#262b3d', muted: '#a3b0c4', line: '#24262d', glow: '#f7b994' },
          idle: '#434854',
          // The same hues, lighter, to stand at least 3:1 over the dark paper.
          chart: { blue: '#98a9ff', teal: '#3fcbb3', purple: '#c79bf2', orange: '#f0a04b', sky: '#7cc4f5', grey: '#9aa1ae' },
          whatsapp,
          accent,
        },
      },
    },
    // The widths where the layout changes: a phone, a large phone, a tablet, a laptop and a wide screen.
    breakpoints: { values: { xs: 0, sm: 640, md: 768, lg: 1024, xl: 1280 } },
    // Corners: a field rounds 8px; a tag 0.75, a box 1.5 and a card 2 of it.
    shape: { borderRadius: 8 },
    // The sizes of text. A screen picks one by its name and never writes a size.
    typography: {
      fontFamily: body,
      fontSize: 15,
      poster: { fontFamily: display, fontSize: 56, fontWeight: 700, lineHeight: 1.08 },
      hero: { fontFamily: display, fontSize: 40, fontWeight: 700, lineHeight: 1.1 },
      display: { fontFamily: display, fontSize: 32, fontWeight: 600, lineHeight: 1.15 },
      headline: { fontFamily: display, fontSize: 28, fontWeight: 600, lineHeight: 1.2 },
      heading: { fontFamily: display, fontSize: 22, fontWeight: 600, lineHeight: 1.25 },
      title: { fontFamily: display, fontSize: 17, fontWeight: 700, lineHeight: 1.3 },
      h1: { fontFamily: display, fontSize: 32, fontWeight: 600, lineHeight: 1.15 },
      h2: { fontFamily: display, fontSize: 28, fontWeight: 600, lineHeight: 1.2 },
      h3: { fontFamily: display, fontSize: 22, fontWeight: 600, lineHeight: 1.25 },
      h4: { fontFamily: display, fontSize: 17, fontWeight: 700, lineHeight: 1.3 },
      h5: { fontFamily: display, fontSize: 15, fontWeight: 700 },
      h6: { fontFamily: display, fontSize: 15, fontWeight: 700 },
      subtitle1: { fontSize: 15, fontWeight: 600 },
      subtitle2: { fontSize: 14, fontWeight: 600 },
      body1: { fontSize: 15, lineHeight: 1.45 },
      body2: { fontSize: 14, lineHeight: 1.45 },
      caption: { fontSize: 13, lineHeight: 1.4 },
      button: { fontSize: 15, fontWeight: 600, textTransform: 'none' },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          'html, body, #root': { height: '100%' },
          // The same starting point the screens were drawn on: no default margins, bullets or fonts of the browser.
          'h1, h2, h3, h4, h5, h6, p, blockquote, figure, dl, dd, ol, ul, pre, fieldset': { margin: 0 },
          'ol, ul, menu': { listStyle: 'none', padding: 0 },
          fieldset: { padding: 0, border: 0, minWidth: 0 },
          legend: { padding: 0 },
          'button, input, select, textarea': { font: 'inherit', color: 'inherit' },
          'img, svg, video, canvas': { display: 'block', verticalAlign: 'middle' },
          'img, video': { maxWidth: '100%', height: 'auto' },
          table: { borderCollapse: 'collapse' },
          body: { WebkitFontSmoothing: 'antialiased' },
          'h1, h2, h3': { textWrap: 'balance' },
          ':focus-visible': { outline: '2px solid var(--mui-palette-primary-main)', outlineOffset: 2 },
        },
      },
      MuiTypography: {
        defaultProps: {
          variantMapping: { poster: 'p', hero: 'p', display: 'h1', headline: 'h1', heading: 'h2', title: 'h2' },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: ({ theme: t }) => ({
            borderRadius: 999,
            minHeight: 40,
            paddingInline: 16,
            variants: [
              { props: { size: 'small' }, style: { minHeight: 32, paddingInline: 12 } },
              // The neutral button: the line in the colour of the dividers, over the paper, tinted when pointed at.
              {
                props: { variant: 'outlined', color: 'inherit' },
                style: { borderColor: t.vars?.palette.divider, backgroundColor: t.vars?.palette.background.paper, '&:hover': { backgroundColor: t.vars?.palette.primary.soft } },
              },
            ],
          }),
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: ({ theme: t }) => ({
            backgroundColor: t.vars?.palette.background.paper,
            '& .MuiOutlinedInput-notchedOutline': { borderColor: t.vars?.palette.divider },
          }),
        },
      },
      // The name over a field is in bold, whichever piece draws it.
      MuiFormLabel: { styleOverrides: { root: { fontWeight: 600 } } },
      // A person by the initials of the name, in the brand colour.
      MuiAvatar: {
        styleOverrides: {
          root: ({ theme: t }) => ({ ...t.typography.caption, width: 36, height: 36, flex: 'none', fontWeight: 700 }),
          colorDefault: ({ theme: t }) => ({ backgroundColor: t.vars?.palette.primary.soft, color: t.vars?.palette.primary.main }),
        },
      },
      // Stacks space their children with gap, so a margin a child sets for itself still counts.
      MuiStack: { defaultProps: { useFlexGap: true } },
      MuiPaper: { defaultProps: { elevation: 0 } },
      MuiLink: {
        defaultProps: { color: 'inherit', underline: 'always' },
        // The line under a link has the full colour of its text.
        styleOverrides: { root: { textDecorationColor: 'currentColor' } },
      },
    },
  },
  ptBR,
)

/** The corner of a phone drawn on a public page, in steps of the corner of a field: a device is rounder than any box of the site. */
export const phoneCorner = 5

/** What does not go on paper, such as the frame of the panel: a printed report is only the report. */
export const noPrint = { '@media print': { display: 'none' } } as const

/** Read by a screen reader and not drawn, such as the name of a column whose meaning the eye gets from the layout. */
export const visuallyHidden = {
  position: 'absolute', width: '1px', height: '1px', p: 0, m: '-1px', overflow: 'hidden', clip: 'rect(0, 0, 0, 0)', whiteSpace: 'nowrap', border: 0,
} as const

/**
 * The colours of the light scheme on paper, whichever scheme is on screen: a printed page is dark text on white.
 * @remarks The variables are the ones MUI writes for the light scheme, set again over the dark one only when printing.
 */
export const printInLight = {
  '@media print': {
    ':root[data-theme="dark"]': theme.generateStyleSheets().map((sheet) => Object.values(sheet)[0]).find((css) => css.colorScheme === 'light'),
  },
}
