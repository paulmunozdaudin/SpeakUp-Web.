`lame.min.js` is lamejs 1.2.1 (https://github.com/zhuker/lamejs), unmodified: the LAME MP3 encoder
(https://lame.sourceforge.net) in JavaScript. License: LGPL.
The package declares LGPL-3.0 (`package.json`); its sources say "version 2 […] or any later version".
`COPYING.txt` is the text that comes in the package, version 2.

It stays a file of its own, outside our bundle, so that it can be replaced.
`public/mp3-worker.js` is ours and only calls it.
