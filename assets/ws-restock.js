/**
 * WS · Restock request (product page). Shows the "notify me" form only while the selected
 * variant is sold out, and keeps the hidden variant field in step with the selection.
 * Listens to 'ws:variant:change' from ws-product.js.
 */
class WsRestock extends HTMLElement {
  connectedCallback() {
    this.onChange = (event) => {
      const { sectionId, variant, available } = event.detail || {};
      if (sectionId && sectionId !== this.dataset.sectionId) return;
      // Keep the form visible after a successful submit so the thank-you message stays.
      if (this.querySelector('.ws-pm__restock-done')) return;
      this.hidden = Boolean(available);
      const field = this.querySelector('[data-ws-restock-variant]');
      if (field && variant) field.value = variant.title || '';
    };
    document.addEventListener('ws:variant:change', this.onChange);
    // After the form posts, Shopify reloads the page; show the result.
    if (this.querySelector('.ws-pm__restock-done, .ws-pm__restock-error')) {
      this.hidden = false;
      this.scrollIntoView({ block: 'center' });
    }
  }

  disconnectedCallback() {
    document.removeEventListener('ws:variant:change', this.onChange);
  }
}

if (!customElements.get('ws-restock')) customElements.define('ws-restock', WsRestock);
