/**
 * WS · Mega menu.
 * Puts the WS mega menu (Header → Menu block, "Use WS mega menu") into the header (desktop) and the menu drawer
 * (mobile). Horizon's own menu stays in the DOM, hidden, so the header's layout logic keeps working.
 *
 * Horizon re-renders ("hydrates") the header menu and drawer shortly after page load, which removes
 * anything added inside them, so a MutationObserver re-mounts the menu whenever its nodes disappear.
 * Horizon's header uses `contain: layout`, so dropdowns are positioned with a probe element instead
 * of position: fixed.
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
    this.onResize = () => {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = setTimeout(() => this.fit(), 120);
    };
    window.addEventListener('resize', this.onResize);

    const header = document.querySelector('#header-component');
    if (header) {
      this.observer = new MutationObserver(() => {
        if (this.remountQueued || !this.needsRemount()) return;
        this.remountQueued = true;
        requestAnimationFrame(() => {
          this.remountQueued = false;
          if (this.needsRemount()) this.mount();
        });
      });
      this.observer.observe(header, { childList: true, subtree: true });
    }
  }

  disconnectedCallback() {
    document.removeEventListener('shopify:section:load', this.mount);
    document.removeEventListener('keydown', this.onKeydown);
    window.removeEventListener('resize', this.onResize);
    this.observer?.disconnect();
    this.unmount();
  }

  get header() {
    return document.querySelector('#header-component');
  }

  get backdrop() {
    return document.querySelector('[data-ws-mm-backdrop]');
  }

  get desktopHost() {
    return [...document.querySelectorAll('#header-component header-menu')].find(
      (el) => !el.closest('.menu-drawer') && el.querySelector('.header-menu__inner')
    );
  }

  needsRemount() {
    const header = this.header;
    if (!header || !this.isConnected) return false;
    if (this.desktopHost && !(this.nav && this.nav.isConnected)) return true;
    if (document.querySelector('.menu-drawer__navigation') && !(this.drawerList && this.drawerList.isConnected)) return true;
    if (!header.classList.contains('ws-mm-on')) return true;
    return false;
  }

  unmount() {
    this.drawerAbort?.abort();
    document.querySelectorAll('[data-ws-mm-mounted]').forEach((el) => el.remove());
    document.querySelectorAll('.ws-mm-host').forEach((el) => el.classList.remove('ws-mm-host'));
    this.header?.classList.remove('ws-mm-on', 'ws-mm-drawer');
    window.removeEventListener('scroll', this.position);
    window.removeEventListener('resize', this.position);
    this.current = null;
  }

  mount() {
    if (!this.isConnected) return;
    this.unmount();
    const style = this.getAttribute('style') || '';

    // Desktop: next to the header's main menu (outside Horizon's re-rendered element)
    const desktopTpl = this.querySelector('template[data-ws-mm-desktop]');
    const host = this.desktopHost;
    if (desktopTpl && host) {
      const nav = /** @type {HTMLElement} */ (desktopTpl.content.firstElementChild.cloneNode(true));
      nav.dataset.wsMmMounted = '';
      nav.setAttribute('style', style);
      if (getComputedStyle(host.parentElement).position === 'static') host.parentElement.style.position = 'relative';
      host.after(nav);
      this.nav = nav;
      this.bindDesktop(nav);
      this.fit();
      document.fonts?.ready.then(() => this.fit());
    }

    // Mobile drawer
    const drawerTpl = this.querySelector('template[data-ws-mm-drawer]');
    const drawerNav = document.querySelector('.menu-drawer__navigation');
    if (drawerTpl && drawerNav) {
      const list = /** @type {HTMLElement} */ (drawerTpl.content.firstElementChild.cloneNode(true));
      list.dataset.wsMmMounted = '';
      list.setAttribute('style', style);
      drawerNav.classList.add('ws-mm-host');
      drawerNav.prepend(list);
      this.drawerList = list;
      this.bindDrawer(list);
    }

    this.header?.classList.add('ws-mm-on');

    // Backdrop lives at the end of <body> (keep only the newest one)
    const backdrops = [...document.querySelectorAll('[data-ws-mm-backdrop]')];
    const backdrop = backdrops.pop();
    backdrops.forEach((el) => el.remove());
    if (backdrop && backdrop.parentElement !== document.body) document.body.append(backdrop);
  }

  /** Mobile drawer: rows open a slide-in page; "Tillbaka" returns; closing the drawer resets it. */
  bindDrawer(root) {
    this.drawerAbort = new AbortController();
    const { signal } = this.drawerAbort;
    root.addEventListener(
      'click',
      (event) => {
        const target = /** @type {Element} */ (event.target);
        const opener = target.closest('[data-ws-dnav-open]');
        if (opener) {
          event.preventDefault();
          this.showSub(root, opener.getAttribute('data-ws-dnav-open'), opener);
          return;
        }
        const back = target.closest('[data-ws-dnav-back]');
        if (!back) return;
        const parent = back.getAttribute('data-ws-dnav-back');
        const parentOpener = parent && root.querySelector(`[data-ws-dnav-open="${CSS.escape(parent)}"]`);
        if (parentOpener) this.showSub(root, parent, parentOpener, true);
        else this.showMain(root);
      },
      { signal }
    );
    const details = root.closest('details');
    details?.addEventListener('toggle', () => details.open || this.showMain(root, true), { signal });
  }

  /** @param {boolean} [back] - Returning from a deeper page (third level) to this one */
  showSub(root, id, opener, back = false) {
    const from = root.querySelector('[data-ws-dnav-sub]:not([hidden])');
    root.querySelectorAll('[data-ws-dnav-sub]').forEach((sub) => (sub.hidden = sub.id !== id));
    root.classList.toggle('is-back', back);
    if (back) setTimeout(() => root.classList.remove('is-back'), 300);
    root.classList.add('is-sub');
    opener.setAttribute('aria-expanded', 'true');
    if (back && from) {
      const deeper = root.querySelector(`[data-ws-dnav-open="${CSS.escape(from.id)}"]`);
      deeper?.setAttribute('aria-expanded', 'false');
      this.lastOpener = opener;
      deeper?.focus({ preventScroll: true });
      return;
    }
    this.lastOpener = opener;
    root.closest('.menu-drawer, .menu-drawer__navigation')?.scrollTo?.({ top: 0 });
    root.querySelector(`#${CSS.escape(id)} [data-ws-dnav-back]`)?.focus({ preventScroll: true });
  }

  showMain(root, silent = false) {
    if (!root.classList.contains('is-sub')) return;
    root.querySelectorAll('[data-ws-dnav-sub]').forEach((sub) => (sub.hidden = true));
    root.querySelectorAll('[data-ws-dnav-open]').forEach((btn) => btn.setAttribute('aria-expanded', 'false'));
    root.classList.remove('is-sub');
    if (silent) return;
    root.classList.add('is-back');
    this.lastOpener?.focus({ preventScroll: true });
    setTimeout(() => root.classList.remove('is-back'), 300);
  }

  /** Steps the bar down (compact → tight → drawer) until it clears the logo and header icons. */
  fit() {
    const nav = this.nav;
    const header = this.header;
    if (!nav || !header || !nav.isConnected) return;
    const levels = ['', 'ws-nav--compact', 'ws-nav--compact ws-nav--tight'];
    header.classList.remove('ws-mm-drawer');
    nav.classList.remove('ws-nav--compact', 'ws-nav--tight');
    if (getComputedStyle(nav).display === 'none') return; // tablet/touch: drawer is used anyway
    for (const level of levels) {
      nav.classList.remove('ws-nav--compact', 'ws-nav--tight');
      if (level) nav.classList.add(...level.split(' '));
      if (!this.collides()) return;
    }
    header.classList.add('ws-mm-drawer');
  }

  collides() {
    const nav = this.nav;
    const links = [...nav.querySelectorAll('.ws-nav__item')];
    if (!links.length) return false;
    const first = links[0].getBoundingClientRect();
    const last = links[links.length - 1].getBoundingClientRect();
    if (Math.abs(first.top - last.top) > 4) return true; // wrapped onto two lines
    const row = nav.closest('.header__columns') || nav.closest('.header__row') || this.header;
    const skip = (node) => {
      const el = node.nodeType === 1 ? node : node.parentElement;
      return !el || nav.contains(el) || el.closest('header-menu, .header__drawer, .menu-drawer, [hidden]') || el.offsetParent === null;
    };
    // What is actually drawn: images, icons and text (not the boxes around them, which can be wide)
    const rects = [];
    row.querySelectorAll('img, svg').forEach((el) => {
      if (!skip(el)) rects.push(el.getBoundingClientRect());
    });
    const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) => (node.textContent.trim() && !skip(node) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
    });
    const range = document.createRange();
    while (walker.nextNode()) {
      range.selectNodeContents(walker.currentNode);
      rects.push(...range.getClientRects());
    }
    const gap = 16;
    return rects.some((r) => {
      if (!r.width || !r.height || r.bottom < first.top || r.top > first.bottom) return false;
      return r.left < last.right + gap && r.right > first.left - gap;
    });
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

  /** Places the open panel full-width directly under the header, whatever its containing block is. */
  position() {
    const header = this.header;
    const item = this.current;
    if (!header || !item || !this.nav) return;
    const panel = /** @type {HTMLElement} */ (item.querySelector('[data-ws-mm-panel]'));
    const probe = this.nav.querySelector('.ws-mm__probe');
    if (!panel || !probe) return;
    const origin = probe.getBoundingClientRect();
    const headerBottom = Math.round(header.getBoundingClientRect().bottom);
    const width = document.documentElement.clientWidth;
    panel.style.top = `${headerBottom - origin.top}px`;
    panel.style.left = `${-origin.left}px`;
    panel.style.width = `${width}px`;
    panel.style.maxHeight = `${Math.max(240, window.innerHeight - headerBottom)}px`;
    this.backdrop?.style.setProperty('--ws-mm-top', `${headerBottom}px`);
  }

  open(item) {
    if (this.current && this.current !== item) this.close(this.current, true);
    this.current = item;
    this.position();
    item.classList.add('is-open');
    item.querySelector('.ws-nav__toggle')?.setAttribute('aria-expanded', 'true');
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
