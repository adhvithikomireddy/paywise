/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Newsreader', 'Georgia', 'Cambria', 'Times New Roman', 'serif'],
        sans: ['Instrument Sans', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        paper: {
          DEFAULT: 'var(--color-paper)',
          warm: 'var(--color-paper-warm)',
          card: 'var(--color-paper-card)',
        },
        ink: {
          DEFAULT: 'var(--color-ink)',
          muted: 'var(--color-ink-muted)',
          subtle: 'var(--color-ink-subtle)',
        },
        rule: {
          DEFAULT: 'var(--color-rule)',
          strong: 'var(--color-rule-strong)',
        },
        accent: {
          DEFAULT: 'var(--color-accent)',
          hover: 'var(--color-accent-hover)',
          soft: 'var(--color-accent-soft)',
          border: 'var(--color-accent-border)',
        },
        status: {
          approve: 'var(--color-status-approve)',
          'approve-bg': 'var(--color-status-approve-bg)',
          'approve-border': 'var(--color-status-approve-border)',
          review: 'var(--color-status-review)',
          'review-bg': 'var(--color-status-review-bg)',
          'review-border': 'var(--color-status-review-border)',
          hold: 'var(--color-status-hold)',
          'hold-bg': 'var(--color-status-hold-bg)',
          'hold-border': 'var(--color-status-hold-border)',
          neutral: 'var(--color-status-neutral)',
          'neutral-bg': 'var(--color-status-neutral-bg)',
          'neutral-border': 'var(--color-status-neutral-border)',
        },
      },
      borderRadius: {
        none: '0px',
        sm: '2px',
        DEFAULT: '3px',
        md: '4px',
        lg: '4px',
      },
      boxShadow: {
        none: 'none',
        popover: '0 8px 24px -6px rgba(26, 26, 23, 0.12), 0 2px 6px -2px rgba(26, 26, 23, 0.06)',
      },
      spacing: {
        18: '4.5rem',
      },
    },
  },
  plugins: [],
};
