/**
 * MihonQT Extension
 * name: Cubari
 * pkg: all.cubari
 * version: 1.6.3
 * code: 3
 * nsfw: 0
 * lang: all
 */

/* global Network, console */

// Port of src/all/cubari (Cubari.kt + Dto.kt). Cubari is URL-driven: a series
// is addressed as /read/<source>/<slug>, so the search box takes a Cubari
// link — including a chapter/page link such as
// https://cubari.moe/read/imgchest/<slug>/1/1/ — or one of the supported
// host links (imgur album, reddit gallery, imgchest, catbox, raw gist) and
// resolves it through the series API.
//
// Not ported: the Android extension fills Popular/Latest from the site's
// reading history, which lives in the remoteStorage cache inside its WebView
// (this runtime has no WebView bridge). Both listings are therefore empty and
// a plain-text query has nothing to match against.
var source = {
    name: "Cubari",
    id: 1002051,
    pkg: "all.cubari",
    lang: "all",
    baseUrl: "https://cubari.moe",
    supportsLatest: false,
    emptyListingHint: "Cubari has no catalogue: paste a cubari.moe link (or an imgur / imgchest / catbox / reddit gallery link) into the search box.",

    SEARCH_FALLBACK_MSG: "Please enter a valid Cubari URL",

    // Cubari.kt volumeNotSpecifiedTerms
    _noVolume: { "Uncategorized": true, "null": true, "": true },
    // "Status: Ongoing" line some gists write next to the "Tags: " one
    // (Dto.kt STATUS_REGEX); the line break is consumed with it
    _statusLine: /^Status: *(.+?)\s*$(\r?\n)?/m,
    _b64: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",

    getPopularManga: function (page) {
        return [];
    },

    getLatestUpdates: function (page) {
        return [];
    },

    getSearchManga: function (query, page, filters) {
        if ((page || 1) !== 1) return [];
        var target = this._parseUrl(query);
        if (!target) {
            // Without the site history there is nothing to match a title
            // against — only links resolve.
            console.log("Cubari: " + this.SEARCH_FALLBACK_MSG);
            return [];
        }
        var manga = this._fetchSeries(target.upstream, target.slug);
        return manga ? [manga] : [];
    },

    getMangaDetails: function (id, url) {
        var manga = { url: String(url || ""), initialized: true };
        var target = this._parseUrl(url);
        if (!target) return manga;
        return this._fetchSeries(target.upstream, target.slug) || manga;
    },

    getChapterList: function (id, url) {
        var target = this._parseUrl(url);
        if (!target) return [];
        var series = this._getSeries(target.upstream, target.slug);
        return series ? this._chaptersFromSeries(series, "/read/" + target.upstream + "/" + target.slug) : [];
    },

    // Cubari.kt getPageList: a chapter URL is either <manga url>/<chapter>/<group>
    // (pages come from the series API) or an external "/chapter/" link that
    // serves a JSON page list.
    getPageList: function (chapterId, url) {
        url = String(url || "");
        if (url.indexOf("/chapter/") !== -1) {
            return this._pagesOf(Network.get(url.charAt(0) === "/" ? this.baseUrl + url : url));
        }
        var target = this._parseUrl(url);
        if (!target) return [];
        var parts = url.replace(/\/+$/, "").split("/");
        var chapterKey = parts[parts.length - 2];
        var groupKey = parts[parts.length - 1];
        var series = this._getSeries(target.upstream, target.slug);
        var chapter = series && series.chapters ? series.chapters[chapterKey] : null;
        var groups = chapter ? chapter.groups : null;
        return groups ? this._pagesOf(groups[groupKey]) : [];
    },

    // ------------- Helpers and whatnot ---------------

    // Cubari.kt fetchSeries / fetchMangaUpdate
    _fetchSeries: function (upstream, slug) {
        var series = this._getSeries(upstream, slug);
        if (!series) return null;
        var mangaUrl = "/read/" + upstream + "/" + slug;
        var manga = this._manga(series.title, series.artist, series.author, series.description,
            series.coverUrl || series.cover, mangaUrl);
        console.log("Cubari: " + manga.title + " (" + mangaUrl + ")");
        return manga;
    },

    _getSeries: function (upstream, slug) {
        var url = this.baseUrl + "/read/api/" + encodeURIComponent(upstream) + "/series/" + encodeURIComponent(slug) + "/";
        console.log("Cubari: series " + url);
        var series = Network.get(url);
        if (!series || typeof series !== "object" || series.error || !series.chapters) {
            console.log("Cubari: series not found (" +
                (series && series.error ? series.error : "unexpected response") + ")");
            return null;
        }
        return series;
    },

    // Cubari.kt parseUrl, plus the site-relative "/read/..." form and the
    // scheme-less links people copy from the address bar.
    _parseUrl: function (text) {
        var query = String(text === undefined || text === null ? "" : text).trim();
        if (!query) return null;

        // legacy cubari:source/slug format
        var legacy = query.match(/^cubari:([^\s\/?#]+)\/([^\s\/?#]+)/i);
        if (legacy) return { upstream: legacy[1], slug: legacy[2] };

        var link = this._splitUrl(query);
        var host = link.host.toLowerCase();
        var seg = link.segments;
        if (!host && seg.length > 0 && seg[0] === "read") host = "cubari.moe";

        var upstream = null;
        var slug = null;
        if (/(^|\.)cubari\.moe$/.test(host)) {
            if (seg.length >= 3) {
                upstream = seg[1];
                slug = seg[2];
            }
        } else if (/(^|\.)imgur\.com$/.test(host) && seg.length >= 2 && (seg[0] === "a" || seg[0] === "gallery")) {
            upstream = "imgur";
            slug = seg[1];
        } else if (/(^|\.)reddit\.com$/.test(host) && seg.length >= 2 && seg[0] === "gallery") {
            upstream = "reddit";
            slug = seg[1];
        } else if (host === "imgchest.com" && seg.length >= 2 && seg[0] === "p") {
            upstream = "imgchest";
            slug = seg[1];
        } else if (/(^|\.)catbox\.moe$/.test(host) && seg.length >= 2 && seg[0] === "c") {
            upstream = "catbox";
            slug = seg[1];
        } else if (/\.githubusercontent\.com$/.test(host)) {
            // Dto.kt: base64("<host prefix><encoded path>"), URL-safe and
            // unpadded like the site's own parser emits it
            upstream = "gist";
            slug = this._base64Url(host.split(".")[0] + link.path);
        }
        return upstream ? { upstream: upstream, slug: slug } : null;
    },

    // Minimal URL split (the engine has no URL object). The text is already
    // percent-encoded, so the path is taken verbatim like HttpUrl.encodedPath.
    _splitUrl: function (text) {
        var m = text.match(/^(?:[a-z][a-z0-9+.-]*:\/\/)?([^\/?#]*)([^?#]*)/i);
        var path = m ? m[2] : "";
        var segments = [];
        var raw = path.split("/");
        for (var i = 0; i < raw.length; i++) {
            if (raw[i]) segments.push(raw[i]);
        }
        return { host: m ? m[1] : "", path: path, segments: segments };
    },

    _base64Url: function (text) {
        // UTF-8 bytes as a binary string (no btoa/TextEncoder in the engine)
        var bin = unescape(encodeURIComponent(text));
        var table = this._b64;
        var out = "";
        for (var i = 0; i < bin.length; i += 3) {
            var b0 = bin.charCodeAt(i);
            var hasB1 = i + 1 < bin.length;
            var hasB2 = i + 2 < bin.length;
            var b1 = hasB1 ? bin.charCodeAt(i + 1) : 0;
            var b2 = hasB2 ? bin.charCodeAt(i + 2) : 0;
            out += table.charAt(b0 >> 2) + table.charAt(((b0 & 3) << 4) | (b1 >> 4));
            if (hasB1) out += table.charAt(((b1 & 15) << 2) | (b2 >> 6));
            if (hasB2) out += table.charAt(b2 & 63);
        }
        return out.replace(/\+/g, "-").replace(/\//g, "_");
    },

    // Cubari.kt parseChapterList
    _chaptersFromSeries: function (series, mangaUrl) {
        var out = [];
        var chapters = series.chapters || {};
        var groupNames = series.groups || {};
        for (var number in chapters) {
            var chapter = chapters[number] || {};
            var volume = chapter.volume === undefined || chapter.volume === null ? "" : String(chapter.volume);
            if (this._noVolume[volume]) volume = "";
            var title = chapter.title || "";
            var groups = chapter.groups || {};
            var releaseDates = chapter.release_date;
            for (var group in groups) {
                out.push({
                    url: this._isList(groups[group]) ? mangaUrl + "/" + number + "/" + group : this._pageSrc(groups[group]),
                    name: (volume ? "Vol." + volume + " " : "") + "Ch." + number + (title.trim() ? " - " + title : ""),
                    dateUpload: this._uploadDate(releaseDates, group),
                    chapterNumber: this._chapterNumber(number),
                    scanlator: groupNames[group] || ""
                });
            }
        }
        out.sort(function (a, b) { return b.chapterNumber - a.chapterNumber; });
        return out;
    },

    // release_date is a per-group unix timestamp in seconds
    _uploadDate: function (releaseDates, group) {
        if (!releaseDates || releaseDates[group] === undefined || releaseDates[group] === null) return 0;
        var seconds = Number(releaseDates[group]);
        return isNaN(seconds) ? 0 : seconds * 1000;
    },

    // chapterNum.toFloatOrNull() ?: -1f
    _chapterNumber: function (key) {
        return /^\s*[+-]?(\d+\.?\d*|\.\d+)\s*$/.test(key) ? parseFloat(key) : -1;
    },

    // Dto.kt createManga
    _manga: function (title, artist, author, description, cover, url) {
        var desc = description || "";
        var tagsAt = desc.indexOf("Tags: ");
        var text = (tagsAt >= 0 ? desc.substring(0, tagsAt) : desc).replace(this._statusLine, "").trim();
        return {
            url: url,
            title: title || "",
            artist: artist || "",
            author: author || "",
            description: text,
            genre: tagsAt >= 0 ? desc.substring(tagsAt + "Tags: ".length) : "",
            status: this._statusOf(desc),
            thumbnail_url: this._absolute(cover),
            initialized: true
        };
    },

    // "ongoing" / "completed" / "cancelled" on the Status line
    _statusOf: function (description) {
        var m = description ? String(description).match(/^Status: *(.+?)\s*$/m) : null;
        if (!m) return 0;
        var status = m[1].trim().toLowerCase();
        if (status === "ongoing") return 1;
        if (status === "completed") return 2;
        if (status === "cancelled") return 5;
        return 0;
    },

    _absolute: function (cover) {
        cover = cover || "";
        return cover.charAt(0) === "/" ? this.baseUrl + cover : cover;
    },

    // Dto.kt pageSrc(): a page is a URL string or { src: "..." }
    _pageSrc: function (page) {
        if (typeof page === "string") return page;
        return page && typeof page === "object" && typeof page.src === "string" ? page.src : "";
    },

    _pagesOf: function (pages) {
        if (!this._isList(pages)) return [];
        var out = [];
        for (var i = 0; i < pages.length; i++) {
            var src = this._pageSrc(pages[i]);
            if (src) out.push(src);
        }
        return out;
    },

    // Arrays handed over from QVariant are array-like but fail Array.isArray()
    _isList: function (value) {
        return value !== null && typeof value === "object" && typeof value.length === "number";
    }
};
