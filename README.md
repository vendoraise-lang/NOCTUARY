# NOCTUARY — A Record of the Night

A dark "nocturnal archive" streetwear site, designed in Claude Design and exported
as a self-contained bundle. Four collectible artifacts: **THE GUARDIAN**,
**THE WANDERER**, **THE ORACLE**, **THE CARTOGRAPHER**.

## Files

| File | Purpose |
|---|---|
| `index.html` | The deployable site (refined bundle). Open it or serve the folder. |
| `index.original.html` | The unmodified Claude Design export (reference). |
| `_page.html` | The decoded, human-editable page (HTML + CSS + the `text/x-dc` component). |
| `_codec.js` | Decode/encode the page in/out of the bundle. |
| `_cutout.js` | Pure-Node white-background remover used to build `assets/`. |
| `assets/` | Product image cutouts (transparent PNGs). |

## How it's built

The page lives inside `index.html` in a `<script type="__bundler/template">` block
as a JSON-stringified HTML document; a manifest block carries the runtime engine and
fonts (gzip + base64). React is loaded at runtime.

## Editing

```bash
node _codec.js decode    # bundle -> _page.html
#   ... edit _page.html ...
node _codec.js encode    # _page.html -> index.html
```

Then reload the browser. A no-op decode→encode is byte-stable; always confirm the
template re-parses and the document still has 4 `</script>` tags.

## Images

Product photos are referenced as `assets/*.png`. The transparent cutouts here are
derived from the brand's flat product shots (white background removed). When this
project is opened in Claude Design, its own canonical images render in their place.

## Hosting

It's a single static `index.html` plus `assets/` — deployable as-is (e.g. GitHub
Pages). It needs internet access at runtime (React from a CDN).
