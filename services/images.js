// services/images.js
// Simple mapping of demo card IDs to Scryfall image URLs (normal size).
// For local/offline later, swap these URIs for require('...') images.
export const CARD_IMAGE_URIS = {
  // Home/demo IDs you’ve been using
  c_ragavan:
    'https://api.scryfall.com/cards/named?exact=Ragavan,%20Nimble%20Pilferer&set=mh2&format=image',
  c_solitude:
    'https://api.scryfall.com/cards/named?exact=Solitude&set=mh2&format=image',
  c_ring:
    'https://api.scryfall.com/cards/named?exact=The%20One%20Ring&set=ltr&format=image',
  c_sheoldred:
    'https://api.scryfall.com/cards/named?exact=Sheoldred,%20the%20Apocalypse&set=dmu&format=image',

  // Search demo IDs (so results show thumbnails too)
  d_ragavan:
    'https://api.scryfall.com/cards/named?exact=Ragavan,%20Nimble%20Pilferer&set=mh2&format=image',
  d_solitude:
    'https://api.scryfall.com/cards/named?exact=Solitude&set=mh2&format=image',
  d_ring:
    'https://api.scryfall.com/cards/named?exact=The%20One%20Ring&set=ltr&format=image',
  d_sheoldred:
    'https://api.scryfall.com/cards/named?exact=Sheoldred,%20the%20Apocalypse&set=dmu&format=image',
  d_fable:
    'https://api.scryfall.com/cards/named?exact=Fable%20of%20the%20Mirror-Breaker%20%2F%2F%20Reflection%20of%20Kiki-Jiki&set=neo&format=image',
};
