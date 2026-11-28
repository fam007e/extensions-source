/**
 * MihonQT Template: MangaThemesia-family WordPress manga sites
 * (formerly WPMangaStream/WPMangaReader).
 * Not installed directly — js/tools/build_js_repo.py inlines this file
 * before the site config when a site declares `template: mangathemesia`.
 *
 * Ported from extensions-source lib-multisrc/mangathemesia (MangaThemesia.kt).
 * Config knobs: mangaPath (Kotlin mangaUrlDirectory), popularOrder,
 * latestOrder, altSelector (seriesAltNameSelector), searchExcludeClass
 * (items carrying this class are dropped from browse/search, Kotlin
 * ":not(:has(.novelabel))"), lockedMarkers (row outerHtml substrings that
 * mark coin/locked chapters; [] disables hiding).
 *
 * Engine notes: the app's CSS engine supports :contains(), attribute
 * operators and `>`/descendant combinators but has NO :has()/:not()/
 * :last-child — label matching that the Kotlin theme does with
 * ":contains(%s) td:last-child" etc. is done by selecting the row and
 * taking the last cell in JS. Chapter/page JSON that Kotlin reads from a
 * base64 data: URL script is decoded with a small inline base64 decoder
 * (QJSEngine has no atob).
 */
function mangathemesiaTemplate(cfg) {
    var T = {
        name: cfg.name,
        id: cfg.id,
        pkg: cfg.pkg,
        lang: cfg.lang,
        baseUrl: cfg.baseUrl,
        supportsLatest: true,

        _mangaPath: cfg.mangaPath || "/manga",
        _popularOrder: cfg.popularOrder || "popular",
        _latestOrder: cfg.latestOrder || "update",
        _altSelector: cfg.altSelector || ".seriestualt, .alternative, .alter",
        _lockedMarkers: cfg.lockedMarkers !== undefined
            ? cfg.lockedMarkers
            : ["lockedChapterModal", "data-athlc-amount", "data-bs-target", "data-coin", "locked-badge"],

        absUrl: function (url) {
            if (!url) return "";
            url = url.trim();
            if (url.indexOf("http://") === 0 || url.indexOf("https://") === 0) return url;
            if (url.indexOf("//") === 0) return "https:" + url;
            if (url.indexOf("/") === 0) return this.baseUrl + url;
            return this.baseUrl + "/" + url;
        },

        // Kotlin Element.imgAttr(): data-lazy-src, data-src, data-cfsrc, src
        imgSrc: function (el) {
            var attrs = ["data-lazy-src", "data-src", "data-cfsrc", "src"];
            for (var i = 0; i < attrs.length; i++) {
                var v = el.attr(attrs[i]);
                if (v) return this.absUrl(v);
            }
            var srcset = el.attr("srcset");
            if (srcset) {
                var first = srcset.split(",")[0].trim().split(/\s+/)[0];
                if (first) return this.absUrl(first);
            }
            return "";
        },

        // English subset of the Kotlin parseStatus keyword lists.
        _status: function (text) {
            var t = (text || "").toLowerCase();
            if (!t) return 0;
            if (/(ongoing|on going|new season|mass released|publishing|updating|emision)/.test(t)) return 1;
            if (/(completed|finished|one-shot|oneshot)/.test(t)) return 2;
            if (/(cancel|dropped|discontinued)/.test(t)) return 5;
            if (/(hiatus|on hold|season end|paused)/.test(t)) return 6;
            return 0;
        },

        // "November 12, 2026" month-name forms, dotted dates, ISO dates,
        // relative "x ago", "today", "yesterday" — matched explicitly so
        // engine Date.parse leniency can't reinterpret the input
        // (05.03.2024 as US May 3, "Mar 5, 26" as 1926, etc.).
        _date: function (raw) {
            if (!raw) return Date.now();
            var t = raw.trim().toLowerCase();
            var now = Date.now();
            // Built from products — plain large literals trip the linter
            var second = 1000, minute = 60 * second, hour = 60 * minute;
            var day = 24 * hour, week = 7 * day, month = 30 * day, year = 365 * day;
            if (t.indexOf("today") !== -1 || t.indexOf("now") === 0) return now;
            if (t.indexOf("yesterday") !== -1) return now - day;
            var rel = t.match(/(\d+)\s*(second|minute|hour|day|week|month|year)/);
            if (rel) {
                var ms = {
                    second: second, minute: minute, hour: hour, day: day,
                    week: week, month: month, year: year
                }[rel[2]];
                return now - parseInt(rel[1], 10) * ms;
            }

            var months = {
                january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
                july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
                jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8,
                sep: 9, sept: 9, oct: 10, nov: 11, dec: 12
            };
            // "November 12, 2026" / "November 12th 2026" / "Nov 12, 26"
            var named = raw.match(/^([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{2}|\d{4})$/);
            if (named) {
                var mo = months[named[1].toLowerCase()];
                if (mo) {
                    var yr = +named[3];
                    if (yr < 100) yr += 2000;
                    return Date.UTC(yr, mo - 1, +named[2]);
                }
            }
            var dotted = raw.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
            if (dotted) {
                var a = parseInt(dotted[1], 10), b = parseInt(dotted[2], 10);
                var day, month;
                if (a > 12) { day = a; month = b; }
                else if (b > 12) { day = b; month = a; }
                else { day = b; month = a; }
                return Date.UTC(+dotted[3], month - 1, day);
            }
            var cleaned = raw.replace(/(\d)(st|nd|rd|th)/g, "$1");
            var ts = Date.parse(cleaned);
            if (!isNaN(ts)) return ts;
            return now;
        },

        // Kotlin ":contains(label)" row lookups, without :last-child:
        // select every candidate and take the LAST one (the value cell
        // follows the label cell in the themesia infotable/imptdt rows).
        _labelValue: function (scope, css) {
            var els = scope.select(css);
            if (els.length === 0) return "";
            return els[els.length - 1].text.replace(/\s+/g, " ").trim();
        },

        _label: function (series, label) {
            // Kotlin: .tsinfo .imptdt:contains(label) i, then
            // .infotable tr:contains(label) td:last-child, then
            // .fmed b:contains(label)+span (the span is inside .fmed).
            var v = this._labelValue(series,
                ".tsinfo .imptdt:contains(" + label + ") i") ||
                this._labelValue(series,
                ".infotable tr:contains(" + label + ") td") ||
                this._labelValue(series,
                ".fmed:contains(" + label + ") span") ||
                "";
            // Sites render "-" or "N/A" placeholders for empty values
            if (!v || v === "-" || v === "N/A" || v.toLowerCase() === "unknown") return "";
            return v;
        },

        _parseMangaList: function (html) {
            var doc = Html.parse(html);
            var out = [];
            var items = doc.select(".listupd .bs .bsx");
            if (items.length === 0) items = doc.select(".utao .uta");
            var exclude = cfg.searchExcludeClass;
            for (var i = 0; i < items.length; i++) {
                var item = items[i];
                if (exclude) {
                    var oh = item.outerHtml();
                    if (oh && oh.indexOf('class="' + exclude) !== -1) continue;
                }
                var a = item.first("a");
                if (!a) continue;
                var href = this.absUrl(a.attr("href"));
                var title = a.attr("title");
                if (!title) title = a.text.replace(/\s+/g, " ").trim();
                if (!href || !title) continue;
                var img = item.first("img");
                out.push({
                    url: href,
                    title: title,
                    thumbnail_url: img ? this.imgSrc(img) : "",
                    status: 0,
                    initialized: false
                });
            }
            return out;
        },

        // Popular/latest/search share the Kotlin searchMangaUrl shape:
        // {base}{mangaPath}/?title=&page=N plus filter params (order here).
        _browse: function (page, order) {
            page = page || 1;
            var url = this.baseUrl + this._mangaPath + "/?page=" + page + "&order=" + order;
            console.log(this.name + ": browse " + url);
            var html = Network.get(url);
            if (!html || typeof html !== "string") return [];
            return this._parseMangaList(html);
        },

        getPopularManga: function (page) {
            return this._browse(page, this._popularOrder);
        },

        getLatestUpdates: function (page) {
            return this._browse(page, this._latestOrder);
        },

        getSearchManga: function (query, page) {
            page = page || 1;
            var url = this.baseUrl + this._mangaPath + "/?title=" +
                      encodeURIComponent(query) + "&page=" + page;
            console.log(this.name + ": search " + url);
            var html = Network.get(url);
            if (!html || typeof html !== "string") return [];
            return this._parseMangaList(html);
        },

        getMangaDetails: function (id, url) {
            url = this.absUrl(url);
            var html = Network.get(url);
            var manga = { url: url, initialized: true };
            if (!html || typeof html !== "string") return manga;
            var doc = Html.parse(html);

            var series = doc.first("div.bigcontent") ||
                         doc.first("div.animefull") ||
                         doc.first("div.main-info") ||
                         doc.first("div.postbody");
            if (!series) return manga;

            var titleEl = series.first(".entry-title");
            if (!titleEl) {
                // Kotlin: .ts-breadcrumb li:last-child span — take the last
                var crumbs = series.select(".ts-breadcrumb li span");
                if (crumbs.length > 0) titleEl = crumbs[crumbs.length - 1];
            }
            if (titleEl) manga.title = titleEl.text.replace(/\s+/g, " ").trim();

            manga.author = this._label(series, "author");
            manga.artist = this._label(series, "artist");

            var descEl = series.first(".desc") ||
                         series.first('.entry-content[itemprop="description"]');
            if (descEl) manga.description = descEl.text.trim();

            // Alternative names appended to the description, like the Kotlin
            var altEl = series.first(this._altSelector);
            if (altEl) {
                var alt = altEl.text.replace(/\s+/g, " ").trim();
                if (alt) {
                    var names = alt.split(/[|\/•,;]/).map(function (s) {
                        return "- " + s.trim();
                    }).join("\n");
                    manga.description = (manga.description ? manga.description + "\n\n" : "") +
                                        "Alternative names:\n" + names;
                }
            }

            var genreEls = series.select("div.gnr a, .mgen a, .seriestugenre a");
            var genres = [];
            for (var g = 0; g < genreEls.length; g++) {
                var gt = genreEls[g].text.trim();
                if (gt) genres.push(gt);
            }
            // Kotlin adds the series type (manga/manhwa/manhua) to the genres
            var type = this._label(series, "type");
            if (type) genres.push(type);
            if (genres.length) {
                manga.genre = genres.join(", ");
            }

            manga.status = this._status(this._label(series, "status"));

            var img = series.first(".thumb img") ||
                      series.first(".infomanga img");
            if (img) manga.thumbnail_url = this.imgSrc(img);

            return manga;
        },

        _isLockedRow: function (rowHtml) {
            if (cfg.lockedMarkers === undefined || this._lockedMarkers.length === 0) return false;
            for (var i = 0; i < this._lockedMarkers.length; i++) {
                if (rowHtml.indexOf(this._lockedMarkers[i]) !== -1) return true;
            }
            return false;
        },

        // Kotlin chapterListSelector: div.bxcl li, div.cl li, #chapterlist li
        // (the ":has(div.chbox):has(div.eph-num)" variant is dropped — the
        // three class/ID selectors cover the theme's actual markup; the
        // coin/locked-chapter ":not(:has(a[data-bs-target=...]))" filter is
        // done on the row HTML in JS).
        getChapterList: function (id, url) {
            url = this.absUrl(url);
            console.log(this.name + ": chapters " + url);
            var html = Network.get(url);
            if (!html || typeof html !== "string") return [];
            var doc = Html.parse(html);

            var rows = doc.select("div.bxcl li, div.cl li, #chapterlist li");
            if (rows.length === 0) rows = doc.select("#chapterlist li");
            var out = [];
            for (var i = 0; i < rows.length; i++) {
                var row = rows[i];
                var a = row.first("a");
                if (!a) continue;
                var href = this.absUrl(a.attr("href"));
                if (!href) continue;
                if (this._isLockedRow(row.outerHtml())) continue;

                var name = "";
                var numEl = row.first(".lch a");
                if (numEl) {
                    name = numEl.text;
                } else {
                    numEl = row.first(".chapternum");
                    name = numEl ? numEl.text : "";
                }
                name = (name || a.text).replace(/\s+/g, " ").trim();
                if (!name) name = "Chapter";

                var dateRaw = "";
                var dateEl = row.first(".chapterdate");
                if (dateEl) dateRaw = dateEl.text;

                var num = 0;
                var m = name.match(/(?:chapter|ch\.?|episode|ep\.?)\s*([\d.]+)/i);
                if (m) {
                    num = parseFloat(m[1]);
                } else {
                    var any = name.match(/[\d.]+/);
                    if (any) num = parseFloat(any[0]);
                }
                if (isNaN(num)) num = 0;

                out.push({
                    url: href,
                    name: name,
                    dateUpload: this._date(dateRaw),
                    chapterNumber: num,
                    scanlator: this.name
                });
            }

            // Kotlin: stamp the latest chapter with the "Updated On" time
            // when the site renders no per-chapter dates.
            if (out.length > 0 && out[0].dateUpload === this._date("")) {
                var m2 = html.match(/itemprop="dateModified"[^>]*datetime="([^"]+)"/);
                if (!m2) m2 = html.match(/datetime="(\d{4}-\d{2}-\d{2})T?[^"]*"/);
                if (m2) {
                    var ts = Date.parse(m2[1]);
                    if (!isNaN(ts)) out[0].dateUpload = ts;
                }
            }
            return out;
        },

        // Minimal base64 decoder (QJSEngine has no atob) for the
        // "ts_reader.run({" script Kotlin reads from a data: URL.
        _b64decode: function (input) {
            var chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
            var clean = input.replace(/[^A-Za-z0-9+/=]/g, "");
            var out = "";
            var bits = 0, acc = 0;
            for (var i = 0; i < clean.length; i++) {
                var c = chars.indexOf(clean.charAt(i));
                if (c < 0) continue;
                if (clean.charAt(i) === "=") break;
                acc = (acc << 6) | c;
                bits += 6;
                if (bits >= 8) {
                    bits -= 8;
                    out += String.fromCharCode((acc >> bits) & 0xff);
                }
            }
            // data: URLs carry UTF-8 — decode multi-byte sequences
            try {
                return decodeURIComponent(escape(out));
            } catch (e) {
                return out;
            }
        },

        // Kotlin pageListParse: div#readerarea img first, then the
        // ts_reader.run JSON (inline script or base64 data: URL).
        getPageList: function (chapterId, url) {
            url = this.absUrl(url);
            console.log(this.name + ": pages " + url);
            var html = Network.get(url);
            if (!html || typeof html !== "string") return [];
            var doc = Html.parse(html);

            var imgs = doc.select("div#readerarea img");
            var out = [];
            var seen = {};
            for (var i = 0; i < imgs.length; i++) {
                var src = this.imgSrc(imgs[i]);
                if (src && !seen[src]) {
                    seen[src] = true;
                    out.push(src);
                }
            }
            if (out.length > 0) return out;

            // ts_reader.run({...}) — inline script or base64 data: URL
            var docString = html;
            var b64El = doc.first('script[src^="data:text/javascript;base64,dHNfcmVhZGVyLnJ1bih7"]');
            if (b64El) {
                var data = b64El.attr("src").replace(/^[^,]*,/, "");
                docString = this._b64decode(data);
            }
            var m = docString.match(/["']?(?:images|imageUrls)["']?\s*[:=]\s*(\[.*?])/);
            if (m) {
                try {
                    var list = JSON.parse(m[1]);
                    for (var j = 0; j < list.length; j++) {
                        var u = this.absUrl(String(list[j]));
                        if (u && !seen[u]) {
                            seen[u] = true;
                            out.push(u);
                        }
                    }
                } catch (e) {
                    console.log(this.name + ": ts_reader JSON parse failed: " + e);
                }
            }
            return out;
        }
    };
    return T;
}


/**
 * MihonQT Extension
 * name: Violet Scans
 * pkg: en.violetscans
 * version: 1.6.8
 * code: 8
 * nsfw: 0
 * template: mangathemesia
 */
/* global mangathemesiaTemplate */

var source = mangathemesiaTemplate({
    name: "Violet Scans",
    id: 1002041,
    pkg: "en.violetscans",
    lang: "en",
    baseUrl: "https://violetmanga.com",
    // Violetscans.kt: mangaUrlDirectory = "/comics", novel entries carry a
    // .novelabel class that Kotlin's ":not(:has(.novelabel))" search
    // selector excludes, and alt names live in a dedicated block.
    mangaPath: "/comics",
    searchExcludeClass: "novelabel",
    altSelector: ".alternative .desktop-titles"
});
