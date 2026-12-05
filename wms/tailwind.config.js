const v = (n) => `var(--${n})`
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // изоляция: все утилиты работают только внутри .wms-root, глобальный preflight отключён
  important: '.wms-root',
  corePlugins: { preflight: false },
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      colors: {
        bg: v('bg'), card: v('card'), line: v('line'), fg: v('fg'), muted: v('muted'),
        primary: v('primary'), 'primary-h': v('primary-h'), accent: v('accent'), 'on-accent': v('on-accent'),
        side: v('side'), 'side-h': v('side-h'),
        warn: v('warn'), 'warn-bg': v('warn-bg'), danger: v('danger'), 'danger-bg': v('danger-bg'),
        info: v('info'), 'info-bg': v('info-bg'), empty: v('empty'), ok: v('ok'),
      },
      borderRadius: { card: '14px' },
      boxShadow: { card: '0 1px 2px rgba(16,24,20,.05), 0 4px 14px rgba(16,24,20,.05)' },
    },
  },
}
