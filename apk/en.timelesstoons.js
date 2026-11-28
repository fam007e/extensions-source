/**
 * MihonQT Template: Keyoapp-platform sites (v1 server-rendered layout).
 * Not installed directly — js/tools/build_js_repo.py inlines this file
 * before the site config when a site declares `template: keyoapp`.
 *
 * Ported from extensions-source lib-multisrc/keyoapp (Keyoapp.kt/KeyoappBase.kt).
 * Config knobs: popularMode ("home" = homepage section, "search" = the
 * /series listing), popularSelector, latestSelector, searchPath,
 * labelAttr (site renders value divs with alt=<label>, erisscans),
 * titleSelector, dateSelector, showPaidChapters.
 *
 * Engine notes (same constraints as the mangathemesia template — the app
 * CSS engine has no :has/:not/:last-child/~): the Kotlin theme's
 * "label div ~ value div" details lookups become a raw-HTML label scan,
 * coin/locked and Upcoming chapter rows are filtered on outerHtml, and
 * page lists try the classic #pages img[uid] + realUrl script flow first,
 * then the client-side reader's embedded "pages" JSON, then plain images.
 */
function keyoappTemplate(cfg) {
    var T = {
        name: cfg.name,
        id: cfg.id,
        pkg: cfg.pkg,
        lang: cfg.lang,
        baseUrl: cfg.baseUrl,
        supportsLatest: true,

        _searchPath: cfg.searchPath || "/series",
        _titleSelector: cfg.titleSelector || "div.grid > h1",
        _dateSelector: cfg.dateSelector || ".text-xs",
        _labelAttr: cfg.labelAttr || "",
        _popularSelector: cfg.popularSelector || ".group.overflow-hidden.grid",

        absUrl: function (url) {
            if (!url) return "";
            url = url.trim();
            if (url.indexOf("http://") === 0 || url.indexOf("https://") === 0) return url;
            if (url.indexOf("//") === 0) return "https:" + url;
            if (url.indexOf("/") === 0) return this.baseUrl + url;
            return this.baseUrl + "/" + url;
        },

        // Keyoapp thumbnails ride on style="background-image:url(...)";
        // Kotlin normalizes the dynamic resize to ?w=480.
        _bgImage: function (el) {
            var style = el.attr("style") || "";
            var m = style.match(/url\(['"]?([^('")]+)/);
            if (!m) return "";
            var url = this.absUrl(m[1]);
            if (!url) return "";
            if (/[?&]w=\d+/.test(url)) return url.replace(/([?&]w=)\d+/, "$1480");
            return url + (url.indexOf("?") === -1 ? "?" : "&") + "w=480";
        },

        _status: function (text) {
            var t = (text || "").toLowerCase();
            if (t === "ongoing") return 1;
            if (t === "dropped") return 5;
            if (t === "paused" || t === "hiatus") return 6;
            if (t === "completed") return 2;
            return 0;
        },

        // MMM d, yyyy (and the usual month-name/dotted/relative forms) —
        // matched explicitly so engine Date.parse leniency can't win.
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

            var months = {
                january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
                july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
                jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8,
                sep: 9, sept: 9, oct: 10, nov: 11, dec: 12
            };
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

        // First non-tag text node after ">Label<" in the raw HTML — the
        // JS replacement for Kotlin's "label div ~ value div" lookups.
        // Status validates against known values so nav dropdown headers
        // ("Status") don't win the first-match race.
        _valueAfterLabel: function (html, label) {
            var validator = null;
            if (label === "Status") {
                validator = /(ongoing|completed|dropped|hiatus|paused)/i;
            }
            var searchFrom = 0;
            for (var attempt = 0; attempt < 10; attempt++) {
                var idx = html.indexOf(">" + label + "<", searchFrom);
                if (idx < 0) return "";
                searchFrom = idx + 1;
                var rest = html.substring(idx + label.length + 1).substring(0, 600);
                var value = "";
                for (var guard = 0; guard < 20; guard++) {
                    rest = rest.replace(/^\s+/, "");
                    if (rest.charAt(0) === "<") {
                        var end = rest.indexOf(">");
                        if (end < 0) return "";
                        rest = rest.substring(end + 1);
                        continue;
                    }
                    value = rest.substring(0, rest.indexOf("<")).replace(/\s+/g, " ").trim();
                    break;
                }
                if (value && (!validator || validator.test(value))) return value;
            }
            return "";
        },

        _itemFromCard: function (item) {
            var a = item.first("a");
            if (!a) return null;
            var href = this.absUrl(a.attr("href"));
            var title = a.attr("title");
            if (!title) title = item.attr("title") || a.text.replace(/\s+/g, " ").trim();
            if (!href || !title) return null;
            var img = item.first("*[style*=background-image]") ||
                      item.first("img");
            return {
                url: href,
                title: title,
                thumbnail_url: img ? (img.hasAttr("style") && (img.attr("style") || "").indexOf("url(") !== -1
                    ? this._bgImage(img) : this._imgSrc(img)) : "",
                status: 0,
                initialized: false
            };
        },

        _imgSrc: function (el) {
            var attrs = ["data-lazy-src", "data-src", "data-cfsrc", "src"];
            for (var i = 0; i < attrs.length; i++) {
                var v = el.attr(attrs[i]);
                if (v) return this.absUrl(v);
            }
            return "";
        },

        _parseCardList: function (items) {
            var out = [];
            for (var i = 0; i < items.length; i++) {
                var card = this._itemFromCard(items[i]);
                if (card) out.push(card);
            }
            return out;
        },

        getPopularManga: function (page) {
            if (cfg.popularMode === "search") return this._searchListing(page, "");
            console.log(this.name + ": popular " + this.baseUrl);
            var html = Network.get(this.baseUrl);
            if (!html || typeof html !== "string") return [];
            var doc = Html.parse(html);
            return this._parseCardList(doc.select(this._popularSelector));
        },

        getLatestUpdates: function (page) {
            page = page || 1;
            var url = this.baseUrl + "/latest/" + (page > 1 ? "?page=" + page : "");
            console.log(this.name + ": latest " + url);
            var html = Network.get(url);
            if (!html || typeof html !== "string") return [];
            var doc = Html.parse(html);
            return this._parseCardList(doc.select(cfg.latestSelector || "div.grid > div.group"));
        },

        _searchListing: function (page, query) {
            page = page || 1;
            var url = this.baseUrl + this._searchPath + "?q=" + encodeURIComponent(query) +
                      (page > 1 ? "&page=" + page : "");
            console.log(this.name + ": search " + url);
            var html = Network.get(url);
            if (!html || typeof html !== "string") return [];
            var doc = Html.parse(html);
            var items = doc.select("#searched_series_page > button");
            if (items.length === 0) items = doc.select("#searched_series_page button");
            // Kotlin matchesQuery: title contains query (client-side filter)
            var out = [];
            for (var i = 0; i < items.length; i++) {
                var card = this._itemFromCard(items[i]);
                if (!card) continue;
                if (query && card.title.toLowerCase().indexOf(query.toLowerCase()) === -1) continue;
                out.push(card);
            }
            return out;
        },

        getSearchManga: function (query, page) {
            return this._searchListing(page, query || "");
        },

        getMangaDetails: function (id, url) {
            url = this.absUrl(url);
            var html = Network.get(url);
            var manga = { url: url, initialized: true };
            if (!html || typeof html !== "string") return manga;
            var doc = Html.parse(html);

            var titleEl = doc.first(this._titleSelector) || doc.first("h1");
            if (titleEl) manga.title = titleEl.text.replace(/\s+/g, " ").trim();

            var photo = doc.first('div[class*="photoURL"]') ||
                        doc.first('div[style*="photoURL"]');
            if (photo) manga.thumbnail_url = this._bgImage(photo);

            var descEl = doc.first("#expand_content p") || doc.first("#expand_content");
            if (descEl) manga.description = descEl.text.trim();

            // Alternative names: spans in the block after the label
            var altIdx = html.indexOf(">Alternative titles<");
            if (altIdx >= 0) {
                var region = html.substring(altIdx, altIdx + 700);
                var spans = region.match(/<span[^>]*>([^<]+)<\/span>/g) || [];
                var names = [];
                for (var s = 0; s < spans.length; s++) {
                    var nm = spans[s].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
                    if (nm && nm !== "No alternative titles.") names.push("- " + nm);
                }
                if (names.length) {
                    manga.description = (manga.description ? manga.description + "\n\n" : "") +
                                        "Alternative names:\n" + names.join("\n");
                }
            }

            var status = this._labelValue(doc, html, "Status");
            manga.status = this._status(status);

            var author = this._labelValue(doc, html, "Author");
            if (author) manga.author = author;
            var artist = this._labelValue(doc, html, "Artist");
            if (artist) manga.artist = artist;

            // Genres: a[href*=genre=]; series type appended first (Kotlin order)
            var genres = [];
            var type = this._labelValue(doc, html, "Type");
            if (type) genres.push(type);
            var genreEls = doc.select('a[href*="genre="]');
            for (var g = 0; g < genreEls.length; g++) {
                var gt = genreEls[g].text.replace(/[\s,]+/g, " ").trim().replace(/,$/, "");
                if (gt && genres.indexOf(gt) === -1) genres.push(gt);
            }
            if (genres.length) manga.genre = genres.join(", ");

            return manga;
        },

        _labelValue: function (doc, html, label) {
            // labelAttr mode (erisscans): the value div itself carries
            // alt="<label>"
            if (this._labelAttr) {
                var el = doc.first('div[' + this._labelAttr + '="' + label + '"]');
                if (el) return el.text.replace(/\s+/g, " ").trim();
                return "";
            }
            return this._valueAfterLabel(html, label);
        },

        getChapterList: function (id, url) {
            url = this.absUrl(url);
            console.log(this.name + ": chapters " + url);
            var html = Network.get(url);
            if (!html || typeof html !== "string") return [];
            var doc = Html.parse(html);

            var rowsA = doc.select("#chapters > a");
            var rows = [];
            for (var r = 0; r < rowsA.length; r++) rows.push(rowsA[r]);
            var rowsD = doc.select("#chapters > div");
            for (var d = 0; d < rowsD.length; d++) rows.push(rowsD[d]);
            var out = [];
            for (var i = 0; i < rows.length; i++) {
                var row = rows[i];
                var rowHtml = row.outerHtml();
                // Kotlin (default prefs): drop paid (img[alt~=Coin]) rows
                if (!cfg.showPaidChapters && rowHtml.indexOf("Coin") !== -1) continue;
                // and upcoming rows
                if (rowHtml.indexOf("Upcoming") !== -1) continue;
                var a = row.first("a");
                if (!a) continue;
                var href = this.absUrl(a.attr("href"));
                var nameEl = row.first(".text-sm");
                var name = (nameEl ? nameEl.text : a.text).replace(/\s+/g, " ").trim();
                if (!href || !name) continue;

                var dateRaw = "";
                var dateEl = row.first(this._dateSelector);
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
            return out;
        },

        // Kotlin CDN_HOST_REGEX/CLEAN_REGEX: realUrl = `...//host/${...}`
        // -> "https://host/uploads"
        _cdnUrl: function (html) {
            var m = html.match(/realUrl\s*=\s*`[^`]*\/\/([^/`]+)/);
            if (!m) return null;
            return "https://" + m[1].replace(/\$\{[^}]*\}/g, "") + "/uploads";
        },

        // The client-side reader variant embeds {"pages": [...]} JSON.
        _jsonPages: function (html) {
            var m = html.match(/"pages"\s*:\s*(\[[^\]]*?\])/);
            if (!m) return [];
            try {
                var list = JSON.parse(m[1]);
                var out = [];
                for (var i = 0; i < list.length; i++) {
                    var u = this.absUrl(String(list[i]));
                    if (u) out.push(u);
                }
                return out;
            } catch (e) {
                return [];
            }
        },

        getPageList: function (chapterId, url) {
            url = this.absUrl(url);
            console.log(this.name + ": pages " + url);
            var html = Network.get(url);
            if (!html || typeof html !== "string") return [];
            var doc = Html.parse(html);

            // 1. classic: #pages img[uid] + realUrl script
            var cdn = this._cdnUrl(html);
            var uidImgs = doc.select("#pages > img");
            var out = [];
            var seen = {};
            for (var i = 0; i < uidImgs.length; i++) {
                var uid = uidImgs[i].attr("uid");
                if (uid && cdn) {
                    var u = cdn + "/" + uid;
                    if (!seen[u]) { seen[u] = true; out.push(u); }
                }
            }
            if (out.length > 0) return out;

            // 2. classic fallback: img src on cdn*.keyoapp.com
            var imgs = doc.select("#pages img");
            for (var j = 0; j < imgs.length; j++) {
                var src = this._imgSrc(imgs[j]);
                if (src && /^(https?:)?\/\/cdn\d*\.keyoapp\.com/.test(src) && !seen[src]) {
                    seen[src] = true;
                    out.push(src);
                }
            }
            if (out.length > 0) return out;

            // 3. client-side reader: embedded pages JSON
            out = this._jsonPages(html);
            if (out.length > 0) return out;

            // 4. last resort: any lazy imgs in the reader area
            var area = doc.first("#page-content") || doc.first("#reader");
            var areaImgs = area ? area.select("img") : doc.select(html, "img");
            for (var k = 0; k < areaImgs.length; k++) {
                var u2 = this._imgSrc(areaImgs[k]);
                if (u2 && u2.indexOf("iconify") === -1 && !seen[u2]) {
                    seen[u2] = true;
                    out.push(u2);
                }
            }
            return out;
        }
    };
    return T;
}


/**
 * MihonQT Extension
 * name: Timeless Toons
 * pkg: en.timelesstoons
 * version: 1.6.27
 * code: 27
 * nsfw: 0
 * template: keyoapp
 */
/* global keyoappTemplate */

var source = keyoappTemplate({
    name: "Timeless Toons",
    id: 1002048,
    pkg: "en.timelesstoons",
    lang: "en",
    baseUrl: "https://timelesstoons.org",
    // Timelesstoons.kt: popular is the homepage "Trending" section
    // (plain .group cards there) and latest cards carry .latest-poster.
    popularSelector: ".group",
    latestSelector: "div.grid > div.group.latest-poster"
});
