# MihonQT JavaScript sources

JS-format manga sources for the [MihonQT](https://github.com/fam007e/mihonQT)
desktop app. CI (`.github/workflows/build_js_repo.yml`) builds this directory
into the **`repo-qt`** branch, which users add to the app via
*More > Extensions > Add repo*:

```
https://raw.githubusercontent.com/fam007e/extensions-source/repo-qt
```

## Layout

```
js/
  lib/      shared theme templates (inlined at build time, never installed)
  <lang>/   site sources, one directory per language (en, all, ...)
  icons/    optional icons, named <pkg>.png
  tools/    build script
```

## Authoring a source

Every site file needs a `MihonQT Extension` metadata header, then a global
`var source = { ... }`:

```js
/**
 * MihonQT Extension
 * name: Example
 * pkg: en.example
 * version: 1.0.0
 * code: 1
 * nsfw: 0
 * template: madara       (optional — see js/lib/)
 */

var source = {
    name: "Example",       // must match the header
    id: 1002010,           // unique numeric id (< 2^53)
    pkg: "en.example",
    lang: "en",
    baseUrl: "https://example.com",
    supportsLatest: true,

    getPopularManga: function (page) { ... },
    getLatestUpdates: function (page) { ... },
    getSearchManga: function (query, page, filters) { ... },
    getMangaDetails: function (id, url) { ... },
    getChapterList: function (id, url) { ... },
    getPageList: function (chapterId, url) { ... }
};
```

Runtime globals provided by the app (a fresh engine for every call, so
nothing persists between calls):

* `Network.get(url, headers?)` — GET; JSON responses are auto-parsed, anything
  else comes back as text, failures as `{error: ...}`. `headers` is an optional
  `{ "Name": "value" }` for this one request (a `Referer` some WAFs insist on,
  MANGA Plus's `SESSION-TOKEN`, ...).
* `Network.getBytes(url, headers?)` — the same, as a binary string:
  `charCodeAt(i)` is byte `i`. For protobuf and anything else that is not
  text (`get` would decode it as UTF-8).
* `Network.post(url, body, headers?)`, `Network.setHeader(name, value)` (kept
  for the rest of the call), `Network.setCookie(name, value)`,
  `Network.sleep(ms)` (at most 5 s — rate limits).
* `Network.randomUUID()` — a version 4 UUID from the system's secure
  generator, for a session token an API expects. The engine's `Math.random()`
  is not a secure one, and two clients seeding from the clock collide.
* `Html.parse(html).select(css)` (Gumbo, no absolute-URL resolution — resolve
  relative hrefs against `baseUrl` yourself). Selectors: tag, `#id`,
  `.class`, `[attr]` with `=`, `^=`, `$=`, `*=`, `~=`, `:contains()`, joined
  by a space, `>` or a comma — nothing else: no `:nth-child()`, `+`, `:not()`
  or parent access, so index what a `select()` returns or read `innerHtml`.
  An element's `text`, `innerHtml` and `outerHtml` are **properties**
  (`a.text.trim()`); `attr()`, `hasAttr()`, `select()` and `first()` are
  methods. Each `Html.parse()` holds its whole page until the call returns,
  so parse once and reuse the document.
* `console.log`.

Lists that come back from `Network` or `select()` are array-like objects:
`length` and indexing work, `Array.isArray()` is false. Do not rely on it.

Declare the globals your file references (app globals plus any template
function) in a `/* global ... */` comment after the header — the built
`apk/<pkg>.js` is self-contained, but static analyzers otherwise flag them
as undefined:

```js
/* global Network, Html, madaraTemplate */
```

A source whose API lives on another host than `baseUrl` (MANGA Plus) can
only reach it once the user marks it **Trusted** in *More > Extensions* — say
so in the extension's description.

### Optional: advanced filters (mihonQT)

An extension may expose `getFilterList()` returning an array of filter
descriptors; the app then shows a Filters sheet in Browse and calls
`getSearchManga(query, page, filters)` with the **same array back**,
entry-for-entry, each input entry carrying a `"value"` field:

```js
getFilterList: function () {
    return [
        { type: "header",   name: "Content" },
        { type: "select",   name: "Status", values: ["Any", "Ongoing", "Completed"], default: 0 },
        { type: "checkbox", name: "English only", default: false },
        { type: "tristate", name: "Tag", default: 0 },   // 0 ignore / 1 include / 2 exclude
        { type: "text",     name: "Author" },
        { type: "sort",     name: "Sort by", values: ["Relevance", "Latest"] }
    ];
}
// values: text = string, select = int index, checkbox = bool,
//         tristate = int, sort = { index, ascending }
// { type: "separator" } and { type: "group", name, filters: [...] } (flattened
// by the app) are also supported. Omit getFilterList() entirely for sources
// without filters — the sheet stays hidden.
```

Read filter values **by index** (the array layout is yours): `filters[1].value`.

Return shapes: manga arrays of `{url, title, thumbnail_url, ...}`
(`status`: 0 unknown / 1 ongoing / 2 completed / 5 cancelled / 6 hiatus),
chapters of `{url, name, dateUpload, chapterNumber, scanlator}`, pages as an
array of URL strings.

### Reader pages (mihonQT)

A page may also be an object, and its URL may carry a fragment the app acts
on before decoding:

```js
getPageList: function (chapterId, url) {
    return [
        "/reader/1.jpg",                                        // plain
        { url: "/reader/2.jpg", headers: { "Referer": "https://..." } },
        { url: imageUrl + "#xor=" + key,                        // XOR with a hex key (MANGA Plus)
          headers: { "Plus-Vw-Token": token } },
        imageUrl + "#unscramble=viz"                            // VIZ's tile scramble
    ];
}
```

`headers` ride along on the image request. The two fragments are decoded
natively, by `#xor=<hex key>` and by the EXIF key in the image respectively.

**Short-lived addresses.** Some sites sign each page address for a few
seconds (VIZ: about ten), far less than a reader sits on a chapter. Resolve
those one page at a time instead of up front: hand the app an opaque handle
marked `lazy` and turn it into an address when asked:

```js
getPageList: function (chapterId, url) {
    var pages = [];
    for (var i = 1; i <= count; i++) pages.push({ url: chapterId + "#" + i, lazy: true });
    return pages;
},
resolvePageUrl: function (pageUrl, chapterUrl) {     // "<image url>" or { url, headers? }
    return askTheSiteFor(pageUrl) + "#unscramble=viz";
}
```

The app calls `resolvePageUrl` off its UI thread right before each page's
request, at most two lazy pages at a time. The address it returns may carry
the fragments above.

**Empty listings.** A source with nothing to browse (Cubari reads whatever
link is pasted into the search box) sets `emptyListingHint: "..."`; the app
shows that line instead of a blank page when Popular or Latest is empty.

Pages as objects, lazy pages, the fragments and `emptyListingHint` need a
MihonQT build newer than v0.5.0-alpha; older builds read pages as plain URL
strings only.

Shared themes live in `js/lib/` and are inlined **before** the site file at
build time (the JS engine has no `require`), so the installed `apk/<pkg>.js`
is always self-contained. Keep templates free of site specifics.

## Build locally

```
python js/tools/build_js_repo.py --out build-qt-repo
node --check build-qt-repo/apk/en.toonily.js
```

`version`/`code` mirror the site's published Android extension version from
this repo (e.g. toonily 1.6.77 / code 77) so the JS port can be traced back
to the Kotlin implementation it was ported from.
