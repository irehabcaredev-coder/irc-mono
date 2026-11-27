/** @type {import('tailwindcss').Config} */
// Design tokens come from DESIGN.md (section 14). Use these names in components; do not write raw hex values.
module.exports = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#285AE8',
          hover: '#204BCC',
          pressed: '#193FAF',
          light: '#EAF0FF',
          blue: '#285AE8', // legacy name, same as DEFAULT
        },
        ink: '#17243A', // headings and high-emphasis text
        body: '#475569', // supporting text
        muted: '#5F6F86', // hints, metadata, placeholders
        page: '#F5F7FB',
        surface: '#FFFFFF',
        subtle: '#F8FAFC',
        line: {
          DEFAULT: '#E2E8F0', // card and panel edges, dividers
          strong: '#CBD5E1',
          input: '#8391A6', // the edge of any control
        },
        disabled: { bg: '#EEF2F7', text: '#8A97AB' },
        // Text and rules on the dark ink surface (footer). Contrast on #17243A: 12.6, 10.5 and 6.1 to 1.
        'on-ink': { DEFAULT: '#E2E8F0', muted: '#CBD5E1', faint: '#94A3B8', line: '#334155' },
        success: { DEFAULT: '#16845B', light: '#E8F5EE', text: '#0F6B49' },
        warning: { DEFAULT: '#A86408', light: '#FFF4DF', text: '#8A5206' },
        error: { DEFAULT: '#C93636', light: '#FDECEC' },
        info: { DEFAULT: '#285AE8', light: '#EAF0FF' },
        accent: {
          red: '#C93636', // legacy name: red now means error only
        },
        paper: {
          DEFAULT: '#F5F7FB',
          subtle: '#F8FAFC',
        },
      },
      fontFamily: {
        heading: ['var(--font-heading)', 'system-ui', 'sans-serif'],
        sans: ['var(--font-body)', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        control: '8px',
        card: '12px',
        dialog: '16px',
      },
      boxShadow: {
        'elev-1': '0 1px 2px rgba(23, 36, 58, 0.06)',
        'elev-2': '0 4px 12px rgba(23, 36, 58, 0.10)',
        'elev-3': '0 12px 32px rgba(23, 36, 58, 0.14)',
      },
    },
  },
  plugins: [],
}
