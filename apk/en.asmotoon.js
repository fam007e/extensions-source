/**
 * MihonQT Template: Keyoapp-platform sites (v2 ajax layout).
 * Not installed directly — js/tools/build_js_repo.py inlines this file
 * before the site config when a site declares `template: keyoappv2`.
 *
 * Ported from extensions-source lib-multisrc/keyoapp (KeyoappV2.kt).
 * Config knobs: showPaidChapters, pageSize (default 20).
 *
 * Flows (all live-verified): browse/search/latest are `_ajax` endpoints —
 * search/popular return JSON {html, has_more} fragments, latest returns
 * an HTML fragment. Details/chapter pages are server-rendered HTML whose
 * label rows are parsed from the raw HTML (no sibling navigation in the
 * app's CSS engine) and whose reader embeds a JSON block with the full
 * "pages" URL array.
 */
function keyoappv2Template(cfg) {
    var T = {
        name: cfg.name,
        id: cfg.id,
        pkg: cfg.pkg,
        lang: cfg.lang,
        baseUrl: cfg.baseUrl,
        supportsLatest: true,

        _pageSize: cfg.pageSize || 20,

        absUrl: function (url) {
            if (!url) return "";
            url = url.trim();
            if (url.indexOf("http://") === 0 || url.indexOf("https://") === 0) return url;
            if (url.indexOf("//") === 0) return "https:" + url;
            if (url.indexOf("/") === 0) return this.baseUrl + url;
            return this.baseUrl + "/" + url;
        },

        _status: function (text) {
            var t = (text || "").toLowerCase();
            if (t === "ongoing") return 1;
            if (t === "dropped") return 5;
            if (t === "paused" || t === "hiatus") return 6;
            if (t === "completed") return 2;
            return 0;
        },

        // Same engine-agnostic parser as the v1/mangathemesia templates.
        _date: function (raw) {
            if (!raw) return Date.now();
            var t = raw.trim().toLowerCase();
            var now = Date.now();
            var second = 1000, minute = 60 * second, hour = 60 * minute;
            var day = 24 * hour, week = 7 * day, month = 30 * day, year = 365 * day;
            if (t.indexOf("today") !== -1 || t.indexOf("now") === 0) return now;
            if (t.indexOf("yesterday") !== -1) return now - day;
            var rel = t.match(/(a|one|\d+)\s*(\w+)\s+ago/);
            if (rel) {
                var n = rel[1] === "a" || rel[1] === "one" ? 1 : parseInt(rel[1], 10);
                var ms = {
                    s: second, sec: second, second: second, seconds: second,
                    m: minute, min: minute, mins: minute, minute: minute, minutes: minute,
                    h: hour, hr: hour, hrs: hour, hour: hour, hours: hour,
                    d: day, day: day, days: day,
                    w: week, wk: week, wks: week, week: week, weeks: week,
                    mo: month, mos: month, month: month, months: month,
                    y: year, yr: year, yrs: year, year: year, years: year
                }[rel[2]];
                if (n && ms) return now - n * ms;
            }
            var named = raw.match(/^([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{2}|\d{4})$/);
            if (named) {
                var months = {
                    january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
                    july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
                    jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8,
                    sep: 9, sept: 9, oct: 10, nov: 11, dec: 12
                };
                var mo = months[named[1].toLowerCase()];
                if (mo) {
                    var yr = +named[3];
                    if (yr < 100) yr += 2000;
                    return Date.UTC(yr, mo - 1, +named[2]);
                }
            }
            var cleaned = raw.replace(/(\d)(st|nd|rd|th)/g, "$1");
            var ts = Date.parse(cleaned);
            if (!isNaN(ts)) return ts;
            return now;
        },

        // Network.get auto-parses JSON; tolerate both object and string.
        _getJsonOrHtml: function (url) {
            var res = Network.get(url);
            if (res && typeof res === "object" && !res.error) return res;
            if (typeof res === "string") {
                try {
                    var parsed = JSON.parse(res);
                    if (parsed && typeof parsed === "object") return parsed;
                } catch (e) { /* plain HTML */ }
                return res;
            }
            return null;
        },

        _parseAjaxCards: function (html) {
            var doc = Html.parse(html);
            var items = doc.select("a.group[href]");
            var out = [];
            for (var i = 0; i < items.length; i++) {
                var item = items[i];
                var link = item.first("h2 a") || item.first("a") || item;
                var href = item.attr("href") || link.attr("href");
                var titleEl = item.first("h2");
                var title = titleEl ? titleEl.text.trim() : (link.attr("title") || "");
                if (!title && link !== item) title = link.text.replace(/\s+/g, " ").trim();
                if (!href || !title) continue;
                var img = item.first("img");
                out.push({
                    url: this.absUrl(href),
                    title: title,
                    thumbnail_url: img ? this.absUrl(img.attr("data-src") || img.attr("src")) : "",
                    status: 0,
                    initialized: false
                });
            }
            return out;
        },

        // Kotlin fetchMangaListPage: ?_ajax=search[&q=][&sort=]&offset=
        getPopularManga: function (page) {
            page = page || 1;
            var url = this.baseUrl + "?_ajax=search&sort=popular&offset=" + (page - 1) * this._pageSize;
            console.log(this.name + ": popular " + url);
            var res = this._getJsonOrHtml(url);
            if (!res) return [];
            if (typeof res === "string") return this._parseAjaxCards(res);
            return this._parseAjaxCards(res.html || "");
        },

        getSearchManga: function (query, page) {
            page = page || 1;
            var q = query ? "&q=" + encodeURIComponent(query) : "";
            var url = this.baseUrl + "?_ajax=search" + q + "&offset=" + (page - 1) * this._pageSize;
            console.log(this.name + ": search " + url);
            var res = this._getJsonOrHtml(url);
            if (!res) return [];
            if (typeof res === "string") return this._parseAjaxCards(res);
            return this._parseAjaxCards(res.html || "");
        },

        // ?_ajax=recent-chapters&page=N -> HTML fragment of ru-cards
        getLatestUpdates: function (page) {
            page = page || 1;
            var url = this.baseUrl + "?_ajax=recent-chapters&page=" + page;
            console.log(this.name + ": latest " + url);
            var res = this._getJsonOrHtml(url);
            var html = typeof res === "string" ? res : (res && (res.html || ""));
            if (!html) return [];
            var doc = Html.parse(html);
            var items = doc.select("article.ru-card");
            var out = [];
            for (var i = 0; i < items.length; i++) {
                var item = items[i];
                var link = item.first("h2.ru-title a") || item.first("a");
                if (!link) continue;
                var href = this.absUrl(link.attr("href"));
                var title = link.text.replace(/\s+/g, " ").trim();
                if (!href || !title) continue;
                var img = item.first("img.ru-cover-img") || item.first("img");
                out.push({
                    url: href,
                    title: title,
                    thumbnail_url: img ? this.absUrl(img.attr("data-src") || img.attr("src")) : "",
                    status: 0,
                    initialized: false
                });
            }
            return out;
        },

        // First non-tag text node after ">Label<" (see keyoapp.js note).
        _valueAfterLabel: function (html, label) {
            var idx = html.indexOf(">" + label + "<");
            if (idx < 0) return "";
            var rest = html.substring(idx + label.length + 1).substring(0, 600);
            for (var guard = 0; guard < 20; guard++) {
                rest = rest.replace(/^\s+/, "");
                if (rest.charAt(0) === "<") {
                    var end = rest.indexOf(">");
                    if (end < 0) return "";
                    rest = rest.substring(end + 1);
                    continue;
                }
                return rest.substring(0, rest.indexOf("<")).replace(/\s+/g, " ").trim();
            }
            return "";
        },

        getMangaDetails: function (id, url) {
            url = this.absUrl(url);
            var html = Network.get(url);
            var manga = { url: url, initialized: true };
            if (!html || typeof html !== "string") return manga;
            var doc = Html.parse(html);

            var titleEl = doc.first("h1");
            if (titleEl) manga.title = titleEl.text.replace(/\s+/g, " ").trim();

            var descEl = doc.first("#series-desc");
            if (descEl) manga.description = descEl.text.trim();

            var cover = doc.first('meta[property="og:image"]');
            if (cover) manga.thumbnail_url = this.absUrl(cover.attr("content"));

            var genres = [];
            var genreEls = doc.select('a[href*="?browse&tag"]');
            for (var g = 0; g < genreEls.length; g++) {
                var gt = genreEls[g].text.trim();
                if (gt) genres.push(gt);
            }
            if (genres.length) manga.genre = genres.join(", ");

            var author = this._valueAfterLabel(html, "Author");
            if (author) manga.author = author;
            var artist = this._valueAfterLabel(html, "Artist");
            if (artist) manga.artist = artist;
            manga.status = this._status(this._valueAfterLabel(html, "Status"));

            return manga;
        },

        // ?_chapters_html=1&series_slug=slug -> JSON {rows_html: "<a.chapter-row...>"}
        // Rows carry data-ch-label / data-ch-locked / data-ch-date (unix s).
        getChapterList: function (id, url) {
            url = this.absUrl(url);
            var slug = url.replace(/^https?:\/\/[^/]+/, "").replace(/^\/+/, "").replace(/\/+$/, "");
            console.log(this.name + ": chapters " + slug);
            var res = this._getJsonOrHtml(this.baseUrl + "?_chapters_html=1&series_slug=" + encodeURIComponent(slug));
            var rowsHtml = null;
            if (res && typeof res === "object") rowsHtml = res.rows_html || "";
            else if (typeof res === "string") {
                try {
                    rowsHtml = JSON.parse(res).rows_html || "";
                } catch (e) {
                    rowsHtml = res;
                }
            }
            if (!rowsHtml) return [];

            var doc = Html.parse(rowsHtml);
            var rows = doc.select("a.chapter-row[href]");
            var out = [];
            for (var i = 0; i < rows.length; i++) {
                var row = rows[i];
                if (!cfg.showPaidChapters && row.attr("data-ch-locked") === "1") continue;
                var href = this.absUrl(row.attr("href"));
                var name = (row.attr("data-ch-label") || row.text).replace(/\s+/g, " ").trim();
                if (!href || !name) continue;

                var ts = 0;
                var unix = row.attr("data-ch-date");
                if (unix) ts = parseInt(unix, 10) * 1000;
                if (!ts) {
                    var dateSpans = row.select(".ch-date-row span");
                    if (dateSpans.length > 0) ts = this._date(dateSpans[dateSpans.length - 1].text);
                }
                if (!ts) ts = Date.now();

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
                    dateUpload: ts,
                    chapterNumber: num,
                    scanlator: this.name
                });
            }
            return out;
        },

        // The v2 reader embeds {"pages": [...]} in a JSON script block;
        // plain <img> readers fall back via the img scan.
        getPageList: function (chapterId, url) {
            url = this.absUrl(url);
            console.log(this.name + ": pages " + url);
            var html = Network.get(url);
            if (!html || typeof html !== "string") return [];
            var doc = Html.parse(html);

            var m = html.match(/"pages"\s*:\s*(\[[^\]]*?\])/);
            if (m) {
                try {
                    var list = JSON.parse(m[1]);
                    var out = [];
                    for (var i = 0; i < list.length; i++) {
                        var u = this.absUrl(String(list[i]));
                        if (u) out.push(u);
                    }
                    if (out.length > 0) return out;
                } catch (e) {
                    console.log(this.name + ": pages JSON parse failed: " + e);
                }
            }

            // fallback: reader imgs
            var imgs = doc.select("#strip-reader img");
            if (imgs.length === 0) imgs = doc.select("img.reader-page");
            var out2 = [];
            var seen = {};
            for (var j = 0; j < imgs.length; j++) {
                var src = imgs[j].attr("data-src") || imgs[j].attr("src");
                src = src ? this.absUrl(src) : "";
                if (src && src.indexOf("iconify") === -1 && !seen[src]) {
                    seen[src] = true;
                    out2.push(src);
                }
            }
            return out2;
        }
    };
    return T;
}


/**
 * MihonQT Extension
 * name: Asmodeus Universe
 * pkg: en.asmotoon
 * version: 1.6.31
 * code: 31
 * nsfw: 0
 * template: keyoappv2
 */
/* global keyoappv2Template */

var source = keyoappv2Template({
    name: "Asmodeus Universe",
    id: 1002042,
    pkg: "en.asmotoon",
    lang: "en",
    baseUrl: "https://asmotoon.com"
    // Asmotoon.kt only tweaks the page size (template default 20).
});
