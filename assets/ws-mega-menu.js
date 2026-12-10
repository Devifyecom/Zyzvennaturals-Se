/**
 * WS · Mega menu images.
 * Moves the image cards from the "WS · Mega menu images" section into the matching dropdown of
 * Horizon's header menu (desktop) and under the matching links in the mobile drawer.
 * Cards are matched by the top-level menu title, case-insensitive. Horizon's files stay unchanged.
 */
const MAX_CARDS = 3;
const norm = (text) => (text || '').replace(/\s+/g, ' ').trim().toLowerCase();

class WsMegaMenu extends HTMLElement {
  connectedCallback() {
    this.inject = this.inject.bind(this);
    this.inject();
    document.addEventListener('shopify:section:load', this.inject);
  }

  disconnectedCallback() {
    document.removeEventListener('shopify:section:load', this.inject);
    WsMegaMenu.clear();
  }

  static clear() {
    document.querySelectorAll('[data-ws-mm-cards]').forEach((el) => el.remove());
    document.querySelectorAll('.ws-mm__grid').forEach((el) => el.classList.remove('ws-mm__grid'));
  }

  /** Cards grouped by menu title: Map<title, DocumentFragment[]> */
  cardsByTitle() {
    const map = new Map();
    this.querySelectorAll('template[data-ws-mm-for]').forEach((tpl) => {
      const key = norm(tpl.dataset.wsMmFor);
      if (!key) return;
      const list = map.get(key) || [];
      if (list.length < MAX_CARDS) list.push(tpl);
      map.set(key, list);
    });
    return map;
  }

  buildRow(templates, modifier) {
    const row = document.createElement('div');
    row.className = `ws-mm__cards${modifier ? ` ws-mm__cards--${modifier}` : ''}`;
    row.dataset.wsMmCards = '';
    row.setAttribute('style', this.getAttribute('style') || '');
    templates.forEach((tpl) => row.append(tpl.content.cloneNode(true)));
    return row;
  }

  inject() {
    if (!this.isConnected) return;
    WsMegaMenu.clear();
    const cards = this.cardsByTitle();
    if (!cards.size) return;

    // Desktop dropdowns
    document.querySelectorAll('header-menu .menu-list__list-item').forEach((item) => {
      const title = norm(item.querySelector(':scope > .menu-list__trigger .menu-list__link-title, :scope > .menu-list__link .menu-list__link-title')?.textContent);
      const templates = cards.get(title);
      const grid = item.querySelector('.mega-menu__grid');
      if (!templates || !grid) return;
      grid.classList.add('ws-mm__grid');
      grid.append(this.buildRow(templates));
    });

    // Mobile drawer
    if (this.dataset.showMobile === 'false') return;
    document.querySelectorAll('.menu-drawer__menu.has-submenu > li').forEach((item) => {
      const title = norm(item.querySelector('.menu-drawer__menu-item--mainlist .menu-drawer__menu-item-text')?.textContent);
      const templates = cards.get(title);
      const childList = item.querySelector('.menu-drawer__menu--childlist');
      if (!templates || !childList) return;
      childList.after(this.buildRow(templates, 'drawer'));
    });
  }
}

if (!customElements.get('ws-mega-menu')) customElements.define('ws-mega-menu', WsMegaMenu);
