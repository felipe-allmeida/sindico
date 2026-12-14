import { createTheme } from '@mui/material/styles'
import { ptBR } from '@mui/material/locale'
import type { CSSProperties } from 'react'

declare module '@mui/material/styles' {
  interface PaletteColor {
    /** The pale background behind a text in the colour, such as a status tag. */
    soft: string
  }
  interface SimplePaletteColorOptions {
    soft?: string
  }
  interface Palette {
    /** The menu: the dark column on the side, or the bar at the bottom of a phone. */
    rail: { main: string; contrastText: string; soft: string }
    /** A state that was not judged, such as a month with nothing to measure. */
    idle: string
  }
  interface PaletteOptions {
    rail?: { main: string; contrastText: string; soft: string }
    idle?: string
  }
  interface TypographyVariants {
    hero: CSSProperties
    display: CSSProperties
    headline: CSSProperties
    heading: CSSProperties
    title: CSSProperties
  }
  interface TypographyVariantsOptions {
    hero?: CSSProperties
    display?: CSSProperties
    headline?: CSSProperties
    heading?: CSSProperties
    title?: CSSProperties
  }
}

declare module '@mui/material/Typography' {
  interface TypographyPropsVariantOverrides {
    hero: true
    display: true
    headline: true
    heading: true
    title: true
  }
}

const display = "'Space Grotesk Variable', 'Segoe UI', system-ui, sans-serif"
const body = "'Inter Variable', 'Segoe UI', system-ui, sans-serif"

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
          primary: { main: '#0a5166', contrastText: '#ffffff', soft: '#cfe6ed' },
          success: { main: '#1e7a46', soft: '#d9f0e2' },
          warning: { main: '#b88600', dark: '#6b4e00', soft: '#fff1c2' },
          error: { main: '#b3261e', soft: '#fde0dd' },
          background: { default: '#e9eef0', paper: '#ffffff' },
          text: { primary: '#0b1a20', secondary: '#41535b' },
          divider: '#c3ced3',
          rail: { main: '#0a3542', contrastText: '#dbe9ee', soft: '#124a5b' },
          idle: '#b3c0c5',
        },
      },
      dark: {
        palette: {
          primary: { main: '#5cc4dc', contrastText: '#04222b', soft: '#123a47' },
          success: { main: '#4ade80', soft: '#12351f' },
          warning: { main: '#facc15', dark: '#fde68a', soft: '#3b3209' },
          error: { main: '#fca5a5', soft: '#451a1a' },
          background: { default: '#071a20', paper: '#0e262e' },
          text: { primary: '#e9f2f4', secondary: '#9db5bd' },
          divider: '#1f3f4a',
          rail: { main: '#051317', contrastText: '#c4d3d8', soft: '#153038' },
          idle: '#3d5761',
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
          variantMapping: { hero: 'p', display: 'h1', headline: 'h1', heading: 'h2', title: 'h2' },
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

/** What does not go on paper, such as the frame of the panel: a printed report is only the report. */
export const noPrint = { '@media print': { display: 'none' } } as const

/** Read by a screen reader and not drawn, such as the name of a column whose meaning the eye gets from the layout. */
export const visuallyHidden = {
  position: 'absolute', width: '1px', height: '1px', p: 0, m: '-1px', overflow: 'hidden', clip: 'rect(0, 0, 0, 0)', whiteSpace: 'nowrap', border: 0,
} as const
