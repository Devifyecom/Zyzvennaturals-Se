/**
 * <ws-best-sellers> — product row with prev/next arrows and a scroll-progress line.
 * Native scroll-snap handles touch swipe; arrows page by one card (desktop only, hidden by CSS
 * below 990px); arrows and the progress line hide when everything fits.
 */
class WsBestSellers extends HTMLElement {
  connectedCallback() {
    this.track = this.querySelector('[data-ws-track]');
    if (!this.track) return;
    this.prev = this.querySelector('[data-ws-prev]');
    this.next = this.querySelector('[data-ws-next]');
    this.arrows = this.querySelector('[data-ws-arrows]');
    this.progress = this.querySelector('[data-ws-progress]');
    this.bar = this.querySelector('[data-ws-progress-bar]');
    this.reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.prev?.addEventListener('click', () => this.page(-1));
    this.next?.addEventListener('click', () => this.page(1));
    this.track.addEventListener('scroll', this.onScroll, { passive: true });
    this.track.addEventListener('keydown', this.onKeydown);

    this.resizeObserver = new ResizeObserver(() => this.update());
    this.resizeObserver.observe(this.track);
    this.update();
  }

  disconnectedCallback() {
    this.resizeObserver?.disconnect();
  }

  get maxScroll() {
    return Math.max(0, this.track.scrollWidth - this.track.clientWidth);
  }

  /** Width of one card plus the gap */
  get step() {
    const items = this.track.children;
    if (items.length > 1) return items[1].getBoundingClientRect().left - items[0].getBoundingClientRect().left;
    return this.track.clientWidth;
  }

  page(dir) {
    this.track.scrollBy({ left: dir * this.step, behavior: this.reduceMotion ? 'auto' : 'smooth' });
  }

  onScroll = () => {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = null;
      this.update();
    });
  };

  onKeydown = (event) => {
    if (event.target !== this.track) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      this.page(event.key === 'ArrowRight' ? 1 : -1);
    }
  };

  update() {
    const max = this.maxScroll;
    const scrollable = max > 2;
    if (this.arrows) this.arrows.hidden = !scrollable;
    if (this.progress) this.progress.hidden = !scrollable;
    if (!scrollable) return;

    const left = this.track.scrollLeft;
    if (this.prev) this.prev.disabled = left <= 2;
    if (this.next) this.next.disabled = left >= max - 2;

    if (this.bar) {
      const visible = this.track.clientWidth / this.track.scrollWidth;
      const fraction = left / max;
      this.bar.style.width = `${visible * 100}%`;
      this.bar.style.transform = `translateX(${(fraction * (1 - visible) * 100) / visible}%)`;
    }
  }
}

if (!customElements.get('ws-best-sellers')) customElements.define('ws-best-sellers', WsBestSellers);
