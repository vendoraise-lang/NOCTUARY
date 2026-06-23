// Decode/encode the __bundler/template block (a JSON-stringified HTML doc).
// Usage: node _codec.js decode   -> writes _page.html
//        node _codec.js encode   -> reads _page.html, rewrites index.html
const fs = require('fs');
const path = require('path');

const INDEX = path.join(__dirname, 'index.html');
const PAGE = path.join(__dirname, '_page.html');
const OPEN = '<script type="__bundler/template">';
const CLOSE = '</script>';

function bounds(doc) {
  const i = doc.indexOf(OPEN);
  if (i < 0) throw new Error('template open tag not found');
  const start = i + OPEN.length;
  const end = doc.indexOf(CLOSE, start);
  if (end < 0) throw new Error('template close tag not found');
  return { start, end };
}

const mode = process.argv[2];
const doc = fs.readFileSync(INDEX, 'utf8');
const { start, end } = bounds(doc);

if (mode === 'decode') {
  const raw = doc.slice(start, end).trim();
  const html = JSON.parse(raw);
  fs.writeFileSync(PAGE, html);
  console.log('decoded -> _page.html', html.length, 'bytes');
} else if (mode === 'encode') {
  const html = fs.readFileSync(PAGE, 'utf8');
  // Escape closing-tag sequences so the outer <script> container is not broken.
  // (split/join avoids a regex-slash matching quirk seen on this Node build.)
  const json = JSON.stringify(html).split('</').join('<' + '\\u002F');
  if (json.includes('</script')) throw new Error('unescaped </script remains — aborting');
  const newDoc = doc.slice(0, start) + '\n' + json + '\n' + doc.slice(end);
  fs.writeFileSync(INDEX, newDoc);
  console.log('encoded -> index.html (template now', json.length, 'chars)');
} else {
  console.error('usage: node _codec.js decode|encode');
  process.exit(1);
}
