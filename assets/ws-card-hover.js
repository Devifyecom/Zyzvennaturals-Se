/**
 * WS · Product card second image on touch screens.
 * Desktop shows the second image on :hover (CSS in ws-base.css). Touch screens have no hover,
 * so touching a card's image (a tap, press or swipe) shows its second image instead. It stays
 * until another card or anything else is touched — like hover on desktop. A normal tap still
 * opens the product.
 */
if (!window.wsCardHoverInit) {
  window.wsCardHoverInit = true;

  const ACTIVE = 'ws-card--touch-active';
  let current = null;

  const clear = () => {
    if (current) current.classList.remove(ACTIVE);
    current = null;
  };

  document.addEventListener(
    'touchstart',
    (event) => {
      const target = event.target instanceof Element ? event.target : null;
      const media = target?.closest('.ws-card--has-hover .ws-card__media');
      const card = media?.closest('.ws-card');
      if (card === current) return;
      clear();
      if (card) {
        card.classList.add(ACTIVE);
        current = card;
      }
    },
    { passive: true }
  );

  // Reset when the page is restored from the back/forward cache.
  window.addEventListener('pageshow', clear);
}
