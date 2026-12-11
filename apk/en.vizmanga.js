/* global Network, Html */

// Shared by the two VIZ sources on viz.com: src/en/vizshonenjump (Viz.kt and
// its ImageInterceptor).
//
// Three things the Kotlin source gets from its OkHttp client are done by hand
// here:
//  * the WAF in front of /manga/get_manga_url answers 403 unless the request
//    carries the chapter page as Referer;
//  * the signed page URLs expire about ten seconds after they are issued, so
//    pages go to the app lazy and are resolved one at a time
//    (resolvePageUrl), the way getImageUrl() does on Android;
//  * the scrambled JPEG is put right by the app (#unscramble=viz).
// Reading what a subscription covers needs an account and the app has no way
// to log into one, so locked chapters are listed with a lock and say so when
// opened. The site is geo-restricted: outside the regions it sells in, the
// series address answers with the service's front page.
function vizTemplate(cfg) {
    var BASE = "https://www.viz.com";
    var GEO_ERROR = "This service is not available in your country.";
    var LOCKED_ERROR = "Only the free chapters can be read: this one needs a VIZ subscription, and the app has no way to log in.";
    var MONTHS = ["January", "February", "March", "April", "May", "June", "July",
        "August", "September", "October", "November", "December"];
    var service = cfg.service;      // "shonenjump" | "vizmanga"
    var category = cfg.category;    // "SjChapterSeries" | "VmChapterSeries"

    // text / innerHtml are properties of an Html element, not methods
    function text(el) {
        return el ? String(el.text).replace(/\s+/g, " ").trim() : "";
    }

    // A site path without its origin, query or fragment, split into segments
    // ("/shonenjump/chapters/one-piece" -> ["", "shonenjump", "chapters", "one-piece"])
    function segments(path) {
        return String(path || "").replace(/^https?:\/\/[^/]+/i, "").split(/[?#]/)[0].split("/");
    }

    function seriesPath(slug) {
        return "/" + service + "/chapters/" + slug;
    }

    // .../chapters/<slug> of this service -> "<slug>"; anything else -> ""
    function slugOf(path) {
        var parts = segments(path);
        return parts.length >= 4 && parts[1] === service && parts[2] === "chapters" ? parts[3] : "";
    }

    function mangaFromElement(a) {
        var slug = slugOf(a.attr("href"));
        if (!slug) return null;
        var img = a.select("div.pos-r img.disp-bl");
        var m = {};
        m.url = seriesPath(slug);
        m.title = text(a.select("div.pad-x-rg")[0]);
        m.thumbnail_url = img.length ? (img[0].attr("data-original") || "") : "";
        return m;
    }

    // div.o_sortable > a.o_chapters-link, in the order of the tiles'
    // data-sort-recent (sortedBy on the Android side). The tiles and their
    // links come in the same document order, so they pair up by position.
    // A blocked region is sent to the service's front page instead, which
    // has no such tiles under this address.
    function parseListing(html) {
        var doc = Html.parse(html);
        var anchors = doc.select("div.o_sortable > a.o_chapters-link");
        if (!anchors.length) throw new Error(GEO_ERROR);
        var tiles = doc.select("div.o_sortable[data-sort-recent]");
        var rows = [];
        var i;
        for (i = 0; i < anchors.length; i++) {
            var m = mangaFromElement(anchors[i]);
            if (!m) continue;
            var recent = i;
            if (tiles.length === anchors.length) recent = parseInt(tiles[i].attr("data-sort-recent"), 10) || 0;
            rows.push({ recent: recent, order: i, manga: m });
        }
        rows.sort(function (x, y) {
            return x.recent - y.recent || x.order - y.order;
        });
        var out = [];
        for (i = 0; i < rows.length; i++) out.push(rows[i].manga);
        return out;
    }

    // The series page: its intro block (section#series-intro), or an error.
    // A blocked region is sent to the service's front page instead, which has
    // no intro but a section.section_static.
    function seriesPage(slug) {
        var doc = Html.parse(Network.get(BASE + seriesPath(slug)));
        var intro = doc.select("section#series-intro");
        if (!intro.length) {
            throw new Error(doc.select("section.section_static").length ? GEO_ERROR
                : "VIZ: series page not found for '" + slug + "'.");
        }
        return { doc: doc, intro: intro[0] };
    }

    // The div right after the intro's h2 (h2 + div): the description
    function descriptionOf(intro) {
        var inner = intro.innerHtml;
        var at = inner.indexOf("</h2>");
        if (at < 0) return "";
        var rest = inner.slice(at + 5).replace(/^\s+/, "");
        if (!/^<div[\s>]/i.test(rest)) return "";
        var divs = Html.parse(rest).select("div");
        return divs.length ? text(divs[0]) : "";
    }

    // "November 29, 2026" (MMMM d, yyyy, UTC) -> milliseconds, or 0
    function parseDate(value) {
        var m = /^([A-Za-z]+) (\d{1,2}), (\d{4})$/.exec(value);
        if (!m) return 0;
        var month = MONTHS.indexOf(m[1]);
        return month < 0 ? 0 : Date.UTC(parseInt(m[3], 10), month, parseInt(m[2], 10));
    }

    // name.substringAfter("Ch. ").substringBefore(':').toFloatOrNull() ?: -1
    function chapterNumber(name) {
        var at = name.indexOf("Ch. ");
        var rest = (at < 0 ? name : name.slice(at + 4)).split(":")[0].trim();
        return /^\d+(\.\d+)?$/.test(rest) ? parseFloat(rest) : -1;
    }

    // get_manga_url for one page; chapterPath is the chapter page, sent as
    // the Referer the WAF insists on
    function fetchPageUrl(chapterId, index, chapterPath) {
        var result = Network.get(BASE + "/manga/get_manga_url?device_id=3&manga_id=" + chapterId + "&pages=" + index, {
            "X-Client-Login": "false",
            "Accept": "*/*",
            "Referer": BASE + chapterPath,
            "Sec-Fetch-Dest": "empty",
            "Sec-Fetch-Mode": "cors",
            "Sec-Fetch-Site": "same-origin"
        });
        if (!result || typeof result !== "object" || typeof result.ok === "undefined") {
            throw new Error("VIZ: could not ask for the page address" +
                (result && result.error ? ": " + result.error : "") + ".");
        }
        return result;
    }

    // {data: {"<index>": url}} as served today; Dto.kt reads data.obj.values[0]
    function imageUrlOf(result) {
        var data = result.data;
        if (!data || typeof data !== "object") return "";
        if (data.obj && data.obj.values && data.obj.values.length) return data.obj.values[0];
        for (var key in data) {
            if (typeof data[key] === "string") return data[key];
        }
        return "";
    }

    function hasAccess(result) {
        return result.ok === 1;
    }

    // A series or chapter address of this service (the Android source's
    // deeplinks), with or without the origin
    function parseLink(query) {
        var parts = segments(query);
        if (parts.length < 4 || parts[1] !== service) return null;
        if (parts[2] === "chapters" && parts[3]) return { series: parts[3] };
        if (parts[3] === "chapter" && parts[4]) return { chapter: "/" + parts.slice(1, 5).join("/") };
        return null;
    }

    function slugFrom(url) {
        var slug = slugOf(url) || segments(url)[3];
        if (!slug) throw new Error("VIZ: not a series address: " + url + ".");
        return slug;
    }

    var T = {
        name: cfg.name,
        id: cfg.id,
        pkg: cfg.pkg,
        lang: cfg.lang,
        baseUrl: BASE,
        supportsLatest: true,

        getPopularManga: function (page) {
            if (page > 1) return [];
            return parseListing(Network.get(BASE + "/manga-books/" + service + "/section/trending-manga"));
        },

        getLatestUpdates: function (page) {
            if (page > 1) return [];
            return parseListing(Network.get(BASE + "/manga-books/" + service + "/section/free-chapters"));
        },

        getSearchManga: function (query, page) {
            if (page > 1) return [];
            query = String(query || "").trim();

            var link = parseLink(query);
            if (link) {
                if (link.series) return [T.getMangaDetails(0, seriesPath(link.series))];
                var html = Network.get(BASE + link.chapter);
                // A chapter address leads back to its series: the page names
                // it (var seriesVanityURL); failing that, the title block's
                // link to it comes before the lists of recommendations
                var vanity = /var seriesVanityURL = "([^"]+)"/.exec(html);
                if (vanity && /^[a-z0-9-]+$/.test(vanity[1])) return [T.getMangaDetails(0, seriesPath(vanity[1]))];
                var found = /<a class="color-black" href="[^"]*\/chapters\/[^"/?#]+"[^>]*>/.exec(html);
                // The two services link to each other's series: take the
                // first link into this one
                var seriesLink = /href="\/(shonenjump|vizmanga)\/chapters\/([^"/?#]+)"/g;
                var subject = found ? found[0] : html;
                var own = null;
                for (var link = seriesLink.exec(subject); link; link = seriesLink.exec(subject)) {
                    if (link[1] === service) {
                        own = link;
                        break;
                    }
                }
                return own ? [T.getMangaDetails(0, seriesPath(own[2]))] : [];
            }
            if (!query) return [];

            var doc = Html.parse(Network.get(BASE + "/search?search=" + encodeURIComponent(query) + "&category=" + category));
            var anchors = doc.select("div.p-cs-tile a.o_property-link");
            var wanted = query.toLowerCase();
            var out = [];
            for (var i = 0; i < anchors.length; i++) {
                var m = mangaFromElement(anchors[i]);
                if (m && m.title.toLowerCase().indexOf(wanted) >= 0) out.push(m);
            }
            return out;
        },

        getMangaDetails: function (id, url) {
            var slug = slugFrom(url);
            var page = seriesPage(slug);
            var by = page.intro.select("span.disp-bl--bm");
            var og = page.doc.select("meta[property=\"og:image\"]");
            var thumb = og.length ? (og[0].attr("content") || "") : "";
            if (!thumb) {
                var img = page.doc.select("section.section_chapters td a > img");
                thumb = img.length ? (img[0].attr("data-original") || "") : "";
            }
            var m = {};
            m.url = seriesPath(slug);
            m.title = text(page.intro.select("h2")[0]);
            m.author = by.length ? text(by[0]).replace(/Created by /g, "") : "";
            m.artist = m.author;
            m.description = descriptionOf(page.intro);
            m.thumbnail_url = thumb;
            m.initialized = true;
            return m;
        },

        // Every chapter of the series, newest first. A locked one keeps its
        // place with a lock in front of its name; its address sits in the
        // javascript: call the link makes instead (tryReadChapter(id,'path')).
        getChapterList: function (id, url) {
            var page = seriesPage(slugFrom(url));
            var anchors = page.doc.select("section.section_chapters a.o_chapter-container[id^=ch-]");
            if (!anchors.length) return [];

            var chapters = [];
            for (var i = 0; i < anchors.length; i++) {
                var a = anchors[i];
                var target = a.attr("data-target-url") || "";
                if (!target) continue;

                var locked = target.indexOf("javascript") === 0;
                var parts = segments(locked ? target.slice(target.indexOf(",'") + 2, target.lastIndexOf("'")) : target);
                if (parts.length < 5 || !parts[4]) continue;

                // The row's first table holds the date, its second the title;
                // a row with a date but no title is a oneshot
                var tables = a.select("table");
                var title = text(a);
                if (tables.length) {
                    title = text(tables[1] && tables[1].select("td")[0]) || "Oneshot";
                }
                var c = {};
                c.url = "/" + parts.slice(1, 5).join("/");
                c.name = (locked ? "\uD83D\uDD12 " : "") + title;
                c.chapterNumber = chapterNumber(c.name);
                c.dateUpload = tables.length ? parseDate(text(tables[0])) : 0;
                chapters.push({ order: i, chapter: c });
            }
            // sortedByDescending chapter_number, ties keeping page order
            chapters.sort(function (x, y) {
                return y.chapter.chapterNumber - x.chapter.chapterNumber || x.order - y.order;
            });
            var out = [];
            for (var j = 0; j < chapters.length; j++) out.push(chapters[j].chapter);
            return out;
        },

        // One lazy page per page of the chapter, resolved by resolvePageUrl
        // when the reader gets to it. The chapter page's `var pages` is the
        // number of pages, numbered from 1: index 0 is a blank lead page
        // (Viz.kt's 0..pageCount carries it along).
        getPageList: function (chapterId, url) {
            var path = segments(url).slice(0, 5).join("/");
            var parts = path.split("/");
            if (parts.length < 5 || !parts[4]) throw new Error("VIZ: not a chapter address: " + url);

            var count = /var pages\s*=\s*(\d+)\s*;/.exec(Network.get(BASE + path));
            if (!count) throw new Error(LOCKED_ERROR);
            if (!hasAccess(fetchPageUrl(parts[4], "1", path))) throw new Error(LOCKED_ERROR);

            var pages = [];
            var last = parseInt(count[1], 10);
            for (var i = 1; i <= last; i++) pages.push({ url: parts[4] + "#" + i, lazy: true });
            return pages;
        },

        resolvePageUrl: function (pageUrl, chapterUrl) {
            var handle = String(pageUrl).split("#");
            var result = fetchPageUrl(handle[0], handle[1], segments(chapterUrl).slice(0, 5).join("/"));
            if (!hasAccess(result)) throw new Error(LOCKED_ERROR);
            var imageUrl = imageUrlOf(result);
            if (!imageUrl) throw new Error("VIZ: the page address response holds no address.");
            return imageUrl + "#unscramble=viz";
        }
    };
    return T;
}


/**
 * MihonQT Extension
 * name: VIZ Manga
 * pkg: en.vizmanga
 * version: 1.6.31
 * code: 31
 * nsfw: 0
 * template: viz
 */

/* global vizTemplate */

// src/en/vizshonenjump, "VIZ Manga": the VIZ Manga chapter library on viz.com
// (same Android extension as VIZ Shonen Jump, its second source).
// Geo-restricted — it only loads from regions the service sells in.
// Free chapters read; locked ones need a subscription the app cannot log into.
var source = vizTemplate({
    name: "VIZ Manga",
    id: 1002071,
    pkg: "en.vizmanga",
    lang: "en",
    service: "vizmanga",
    category: "VmChapterSeries"
});
