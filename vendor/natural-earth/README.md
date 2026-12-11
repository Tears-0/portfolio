# Natural Earth · 1:110m land

`land/ne_110m_land.geojson` is Natural Earth's 1:110m physical land data, in the public domain
(<https://www.naturalearthdata.com/about/terms-of-use/>). Downloaded on 10 Dec 2026, with the
owner's OK, from
<https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson>
(138,160 bytes, SHA-256 `9e0729ee253ca7d7a5c4ae9395fb1902264c5377c52e224d13dd85010e2835d9`).

`npm run atlas` (`scripts/build-atlas.ts`) checks that it is plain GeoJSON, simplifies it and
writes `src/data/atlas.json`, which the hologram Earth (Act II, Transitions A and B) draws. The
land's outlines double as the coastlines. Credited in the colophon.
