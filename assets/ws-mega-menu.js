/**
 * WS · Mega menu.
 * Puts the menu built in the "WS · Mega menu" section into the header (desktop) and the menu drawer
 * (mobile), in place of Horizon's menu, which stays in the DOM hidden so the header's own layout
 * logic keeps working. Handles hover / click / keyboard opening of the full-width dropdowns.
 */
const OPEN_DELAY = 90;
const CLOSE_DELAY = 160;

class WsMegaMenu extends HTMLElement {
  connectedCallback() {
    this.mount = this.mount.bind(this);
    this.onKeydown = this.onKeydown.bind(this);
    this.position = this.position.bind(this);
    this.mount();
    document.addEventListener('shopify:section:load', this.mount);
    document.addEventListener('keydown', this.onKeydown);
  }

  disconnectedCallback() {
    document.removeEventListener('shopify:section:load', this.mount);
    document.removeEventListener('keydown', this.onKeydown);
    this.unmount();
  }

  get backdrop() {
    return document.querySelector('[data-ws-mm-backdrop]');
  }

  unmount() {
    document.querySelectorAll('[data-ws-mm-mounted]').forEach((el) => el.remove());
    document.querySelectorAll('.ws-mm-host').forEach((el) => el.classList.remove('ws-mm-host'));
    window.removeEventListener('scroll', this.position);
    window.removeEventListener('resize', this.position);
  }

  mount() {
    if (!this.isConnected) return;
    this.unmount();

    // Desktop: the header's main menu (not the one inside the drawer)
    const desktopTpl = this.querySelector('template[data-ws-mm-desktop]');
    const host = [...document.querySelectorAll('#header-component header-menu')].find(
      (el) => !el.closest('.menu-drawer') && el.querySelector('.header-menu__inner')
    );
    if (desktopTpl && host) {
      const nav = desktopTpl.content.firstElementChild.cloneNode(true);
      nav.dataset.wsMmMounted = '';
      nav.setAttribute('style', this.getAttribute('style') || '');
      host.classList.add('ws-mm-host');
      host.append(nav);
      this.nav = nav;
      this.bindDesktop(nav);
    }

    // Mobile drawer
    const drawerTpl = this.querySelector('template[data-ws-mm-drawer]');
    const drawerNav = document.querySelector('.menu-drawer__navigation');
    if (drawerTpl && drawerNav) {
      const list = drawerTpl.content.firstElementChild.cloneNode(true);
      list.dataset.wsMmMounted = '';
      list.setAttribute('style', this.getAttribute('style') || '');
      drawerNav.classList.add('ws-mm-host');
      drawerNav.prepend(list);
    }

    // Backdrop lives at the end of <body> so it can sit over the page (keep only the newest one)
    const backdrops = [...document.querySelectorAll('[data-ws-mm-backdrop]')];
    const backdrop = backdrops.pop();
    backdrops.forEach((el) => el.remove());
    if (backdrop && backdrop.parentElement !== document.body) document.body.append(backdrop);
  }

  bindDesktop(nav) {
    nav.querySelectorAll('[data-ws-mm-item]').forEach((item) => {
      let timer;
      const toggle = item.querySelector('.ws-nav__toggle');
      item.addEventListener('pointerenter', (event) => {
        if (event.pointerType === 'touch') return;
        clearTimeout(timer);
        timer = setTimeout(() => this.open(item), this.current ? 0 : OPEN_DELAY);
      });
      item.addEventListener('pointerleave', (event) => {
        if (event.pointerType === 'touch') return;
        clearTimeout(timer);
        timer = setTimeout(() => this.close(item), CLOSE_DELAY);
      });
      toggle?.addEventListener('click', () => (item.classList.contains('is-open') ? this.close(item) : this.open(item)));
      item.addEventListener('focusout', (event) => {
        if (!item.contains(/** @type {Node} */ (event.relatedTarget))) this.close(item);
      });
    });
  }

  position() {
    const header = document.querySelector('#header-component');
    if (!header || !this.nav) return;
    const bottom = Math.max(0, Math.round(header.getBoundingClientRect().bottom));
    this.nav.style.setProperty('--ws-mm-top', `${bottom}px`);
  }

  open(item) {
    if (this.current && this.current !== item) this.close(this.current, true);
    this.position();
    item.classList.add('is-open');
    item.querySelector('.ws-nav__toggle')?.setAttribute('aria-expanded', 'true');
    this.current = item;
    window.addEventListener('scroll', this.position, { passive: true });
    window.addEventListener('resize', this.position);
    const backdrop = this.backdrop;
    if (backdrop) {
      backdrop.hidden = false;
      requestAnimationFrame(() => backdrop.classList.add('is-visible'));
    }
  }

  close(item, switching = false) {
    if (!item.classList.contains('is-open')) return;
    item.classList.remove('is-open');
    item.querySelector('.ws-nav__toggle')?.setAttribute('aria-expanded', 'false');
    if (this.current === item) this.current = null;
    if (switching) return;
    window.removeEventListener('scroll', this.position);
    window.removeEventListener('resize', this.position);
    this.backdrop?.classList.remove('is-visible');
  }

  onKeydown(event) {
    if (event.key !== 'Escape' || !this.current) return;
    const toggle = this.current.querySelector('.ws-nav__toggle');
    this.close(this.current);
    toggle?.focus();
  }
}

if (!customElements.get('ws-mega-menu')) customElements.define('ws-mega-menu', WsMegaMenu);
