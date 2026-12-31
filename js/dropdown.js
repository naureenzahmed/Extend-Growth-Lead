// A dropdown: a button that opens a small list under it, on the PLG Inbox and the Timing Engine.
// options is a list of [value, name]. on turns the button black, for a filter that is in use.
export const dropdown = (key, label, options, value, on) => {
  const now = options.find(([v]) => v === value)[1];
  return `<div class="plg-drop">
    <button type="button" class="select small-sq plg-menu ${on ? 'on' : ''}" data-menu="${key}" aria-haspopup="menu" aria-expanded="false" aria-label="${label}: ${now}">${now}</button>
    <div class="plg-options" role="menu" aria-label="${label}" hidden>
      ${options.map(([v, name]) => `<button type="button" role="menuitemradio" aria-checked="${v === value}" tabindex="-1" data-option="${key}" data-value="${v}">${name}</button>`).join('')}
    </div></div>`;
};

const closeMenus = () => document.querySelectorAll('.plg-options:not([hidden])').forEach((x) => { x.hidden = true; x.previousElementSibling.setAttribute('aria-expanded', 'false'); });
// Registered once, since the pages redraw.
document.addEventListener('click', (e) => { if (!e.target.closest('.plg-drop')) closeMenus(); });

// Makes the dropdowns in el open and close. pick(key, value) is called when one is chosen.
export function wireDropdowns(el, pick) {
  el.querySelectorAll('[data-option]').forEach((x) => x.addEventListener('click', () => pick(x.dataset.option, x.dataset.value)));
  el.querySelectorAll('.plg-drop').forEach((drop) => {
    const [button, list] = drop.children;
    const items = [...list.children];
    const open = () => { closeMenus(); list.hidden = false; button.setAttribute('aria-expanded', 'true'); const now = items.find((x) => x.getAttribute('aria-checked') === 'true') || items[0]; list.scrollTop = now.offsetTop - list.clientHeight / 2; now.focus({ preventScroll: true }); };
    button.addEventListener('click', () => (list.hidden ? open() : closeMenus()));
    drop.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') { closeMenus(); return; }
      if (e.key === 'Escape' && !list.hidden) { closeMenus(); button.focus(); return; }
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      if (list.hidden) open();
      else items[(items.indexOf(document.activeElement) + step + items.length) % items.length].focus();
    });
  });
}
