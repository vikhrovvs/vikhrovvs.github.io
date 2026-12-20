// Run before the first stylesheet so a saved choice also applies on first paint.
(() => {
  const key = 'vikhrovvs.theme';
  const system = matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  const labels = { system: 'Как в системе', light: 'Светлая', dark: 'Тёмная' };
  const icons = {
    system: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4m-5 0h10"/>',
    light: '<circle cx="12" cy="12" r="4"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4"/>',
    dark: '<path d="M20.8 14.2A9.1 9.1 0 0 1 9.8 3.2a9.1 9.1 0 1 0 11 11Z"/>',
  };
  const icon = mode => `<svg aria-hidden="true" viewBox="0 0 24 24">${icons[mode]}</svg>`;
  let mode = 'system';
  let picker;
  const meta = document.querySelector('meta[name="theme-color"]');
  const darkColor = meta.content;

  function apply() {
    const theme = mode === 'system' ? (system.matches ? 'dark' : 'light') : mode;
    if (picker) {
      const select = picker.querySelector('select');
      if (select) {
        select.value = mode;
        picker.title = 'Тема — ' + labels[mode];
        picker.querySelector('svg').innerHTML = icons[mode];
      } else {
        for (const button of picker.querySelectorAll('button')) {
          button.setAttribute('aria-pressed', button.value === mode);
        }
      }
    }
    if (root.dataset.theme === theme) return;
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
    meta.content = theme === 'light' ? '#f5f6ef' : darkColor;
    window.dispatchEvent(new Event('themechange'));
  }

  function restore() {
    try {
      const value = localStorage.getItem(key);
      mode = Object.hasOwn(labels, value) ? value : 'system';
    } catch { /* Private browsing can disable storage. */ }
    apply();
  }

  function choose(value) {
    mode = value;
    try { localStorage.setItem(key, mode); } catch { /* Keep the in-page choice. */ }
    apply();
  }

  restore();
  system.addEventListener('change', apply);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) restore();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) restore(); });

  document.addEventListener('DOMContentLoaded', () => {
    picker = document.querySelector('.theme-picker');
    // Arrow keys belong to the picker even on pages with camera or game shortcuts.
    picker.addEventListener('keydown', event => event.stopPropagation());
    if (picker.classList.contains('expanded')) {
      for (const [value, label] of Object.entries(labels)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.value = value;
        button.title = label;
        button.setAttribute('aria-label', label);
        button.innerHTML = icon(value) + `<span>${label}</span>`;
        button.addEventListener('click', () => choose(value));
        picker.append(button);
      }
    } else {
      const select = document.createElement('select');
      select.setAttribute('aria-label', 'Тема');
      for (const [value, label] of Object.entries(labels)) select.add(new Option(label, value));
      select.addEventListener('change', () => choose(select.value));
      picker.innerHTML = icon(mode);
      picker.append(select);
    }
    apply();
  });
})();
