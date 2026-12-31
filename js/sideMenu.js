// The line icons beside a title on the home page.
const ICONS = {
  home: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6 10v9h12v-9"/>',
  notes: '<rect x="5" y="4" width="14" height="16" rx="2"/><path d="M8.5 9h7M8.5 12.5h7M8.5 16h4"/>',
};
export const markIcon = (name) => `<span class="mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg></span>`;

// The Extend logo for the top left corner of every page. It always leads to the home page.
export function siteLogo() {
  return `<a class="site-logo" href="#home"><img src="img/extend-logo.png" width="849" height="158" alt="Extend home" /></a>`;
}

const HOME = { label: 'Home', icon: '<path d="M3 10.5 11 3.5l8 7"/><path d="M5 9v9.5h12V9M9 18.5V13h4v5.5"/>' };

// The side menu, the same on every page: Home, then each section's name with its pages under it.
// sections: [{ key, label, pages: { name: { label, icon } } }]. A page's address is #key-name.
export function sideMenu(sections, page, view) {
  const link = (href, on, p) => `
            <a href="${href}" class="${on ? 'active' : ''}" ${on ? 'aria-current="page"' : ''}>
              <svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p.icon}</svg>
              <span>${p.label}</span>
            </a>`;
  return `
        <nav class="nav" aria-label="Pages">
          <div class="nav-group">${link('#home', page === 'home', HOME)}</div>
          ${sections.map((s) => `
          <div class="nav-group" role="group" aria-labelledby="nav-${s.key}">
            <div class="nav-title" id="nav-${s.key}">${s.label}</div>
            ${Object.entries(s.pages).map(([name, p]) => link(`#${s.key}-${name}`, s.key === page && name === view, p)).join('')}
          </div>`).join('')}
        </nav>`;
}

// The Menu button that opens the side menu on small screens.
export function wireMenu(root) {
  const side = root.querySelector('.side');
  // Every page draws the menu again, so on a short screen this scrolls it to the open page.
  const open = side.querySelector('.nav .active');
  if (open.offsetTop + open.offsetHeight > side.clientHeight) side.scrollTop = open.offsetTop - side.clientHeight / 2;
  side.querySelector('.menu-btn').addEventListener('click', (e) => {
    const isOpen = side.classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', String(isOpen));
  });
}
