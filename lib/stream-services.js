// The streaming services an album can link to, in render order.
//
// Shared by build-merch.js (the pill row under each album header) and
// build-music.js (the small buttons under "Stream or buy" on /music/<id>/,
// and the MusicAlbum sameAs). One list so the two pages can never disagree
// about which services exist, what they are called or what order they sit in.
//
// A slot whose URL is an empty string in merch.json is simply absent: no
// button, no placeholder. Nothing is ever defaulted or guessed -- an unknown
// link stays empty until someone actually has it.

module.exports = [
  { key: 'spotify', label: 'Spotify' },
  { key: 'apple', label: 'Apple Music' },
  { key: 'deezer', label: 'Deezer' },
  { key: 'tidal', label: 'Tidal' },
  { key: 'amazon', label: 'Amazon Music' },
  { key: 'youtube', label: 'YouTube Music' },
  { key: 'bandcamp', label: 'Bandcamp' },
  { key: 'soundcloud', label: 'SoundCloud' }
];
