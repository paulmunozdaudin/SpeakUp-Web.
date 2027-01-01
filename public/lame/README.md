`lame.min.js` is lamejs 1.2.1 (https://github.com/zhuker/lamejs), unmodified: the LAME MP3 encoder
(https://lame.sourceforge.net) in JavaScript. License: LGPL, in `COPYING.txt`.

It stays a file of its own, outside our bundle, so that it can be replaced.
`public/mp3-worker.js` is ours and only calls it.
