/**
 * MihonQT Template: MANGA Plus by SHUEISHA (one source per language).
 * Not installed directly — js/tools/build_js_repo.py inlines this file
 * before the site config when a source declares `template: mangaplus`.
 *
 * Ported from extensions-source src/all/mangaplus (MangaPlus.kt + Dto.kt).
 * The API speaks protobuf, so responses are fetched with Network.getBytes()
 * (a binary string, one char per byte) and decoded here field by field —
 * Dto.kt's @ProtoNumber annotations are the field numbers below.
 *
 * Page images are XOR-encrypted with a per-title key and only served with
 * the chapter's view token, so every page is handed over as
 * { url: "<image>#xor=<key>", headers: { "Plus-Vw-Token": token } } (the
 * app's #xor= image transform replaces the Kotlin XorInterceptor).
 *
 * The API host (jumpg-webapi.tokyo-cdn.com) is not the base URL's host:
 * the source has to be Trusted, like MangaDex/Webtoons.
 *
 * Needs the app's page-header / binary-fetch / random-UUID / #xor= support.
 * Preferences of the Android extension (image quality, split double pages,
 * subtitle only) are not ported; the upstream defaults are used.
 *
 * Config: lang (en, es, fr, id, pt-BR, ru, th, vi, de) picks the internal
 * language and which titles are listed.
 */
/* global Network */

function mangaplusTemplate(cfg) {
    var API_URL = "https://jumpg-webapi.tokyo-cdn.com/api";
    var second = 1000;
    var NOT_FOUND_SUBJECT = "Not Found";
    // SharedPreferences defaults of MangaPlus.kt
    var IMAGE_QUALITY = "super_high";
    var SPLIT_IMAGES = true;
    var SUBTITLE_ONLY = false;

    var LANGUAGE_SPANISH = 1;
    var SCHEDULE_COMPLETED = 8;
    var SCHEDULE_ONE_SHOT = 9;
    var SCHEDULE_HIATUS = 10;
    // Some hiatus titles keep their regular schedule and only say so in this text
    var HIATUS_REGEX = /on (a )?hiatus|suspendid|suspendu/i;
    var MAGAZINES = {
        1: "Weekly Shounen Jump", 2: "Jump SQ.", 3: "V Jump", 4: "Weekly Young Jump",
        5: "Shounen Jump+", 8: "MANGA Plus Creators", 9: "Manga Mee", 12: "Tonari no Young Jump",
        16: "Saikyou Jump", 19: "Shounen Jump GIGA", 20: "Ultra Jump", 21: "Dash X Comic",
        23: "Bessatsu Margaret", 24: "Young Jump+"
    };
    // messages_en.properties
    var MESSAGES = {
        chapter_expired: "The chapter reading period has expired.",
        not_available: "Title not available in this language.",
        title_removed: "This title was removed from the MANGA Plus catalogue.",
        unknown_error: "An unknown error happened."
    };
    var LANG_NAMES = { en: "eng", es: "esp", fr: "fra", id: "ind", "pt-BR": "ptb", ru: "rus", th: "tha", vi: "vie", de: "deu" };
    // LANGUAGE_* of Dto.kt ("id" is quoted: the build script reads a bare `id: <n>` as the source id)
    var LANG_CODES = { en: 0, es: 1, fr: 2, "id": 3, "pt-BR": 4, ru: 5, th: 6, de: 7, vi: 9 };
    // Filters.kt TypeFilter.TYPES
    var TYPES = ["serializing", "completed", "one-shot"];
    var TYPE_LABELS = ["Serializing", "Completed", "One-shot"];
    // Genre tags of title_list/all_v3 (TagName.name); entries are matched by name
    var GENRES = ["Battle / Action", "Comedy", "Sport / Club Activities ", "Mystery / Thriller", "Romance",
        "Horror / Supernatural", "Spin-off", "Sci-Fi / Fantasy", "Romantic Comedy", "Drama", "Food",
        "History / Period", "Gangsta", "One-shot", "Manga Award"];

    var T = {
        name: cfg.name,
        id: cfg.id,
        pkg: cfg.pkg,
        lang: cfg.lang,
        baseUrl: "https://mangaplus.shueisha.co.jp",
        supportsLatest: true,

        _langName: LANG_NAMES[cfg.lang],
        _langCode: LANG_CODES[cfg.lang],

        getPopularManga: function (page) {
            if ((page || 1) !== 1) return [];
            var success = this._success(this._api("/title_list/rankingV2", {
                lang: this._langName, type: "hottest", clang: this._langName }));
            var ranking = success ? this._first(success, 37) : undefined;
            if (ranking === undefined) return [];
            // TitleRankingView.rankedTitles -> RankedTitle.titles
            var titles = [];
            var groups = this._list(this._message(ranking), 3);
            for (var g = 0; g < groups.length; g++) {
                var list = this._list(this._message(groups[g]), 2);
                for (var i = 0; i < list.length; i++) titles.push(this._title(list[i]));
            }
            return this._mangas(this._inLanguage(titles));
        },

        getLatestUpdates: function (page) {
            if ((page || 1) !== 1) return [];
            var success = this._success(this._api("/web/web_homeV4", {
                lang: this._langName, clang: this._langName }));
            var home = success ? this._first(success, 38) : undefined;
            if (home === undefined) return [];
            var hf = this._message(home);

            // WebHomeView.groups -> UpdatedTitleGroup.titles, then the featured title
            var entries = [];
            var groups = this._list(hf, 2);
            for (var g = 0; g < groups.length; g++) {
                var list = this._list(this._message(groups[g]), 2);
                for (var i = 0; i < list.length; i++) entries.push(list[i]);
            }
            var featured = this._first(hf, 7);
            var featuredTitle = featured === undefined ? undefined : this._first(this._message(featured), 2);
            if (featuredTitle !== undefined) entries.push(featuredTitle);

            // sortedByDescending(UpdatedAt.updatedAt), then every
            // UpdatedTitle.latestChapters -> LatestChapter.title
            var infos = [];
            for (var e = 0; e < entries.length; e++) {
                var ef = this._message(entries[e]);
                infos.push({ updatedAt: this._first(ef, 6) || 0, chapters: this._list(ef, 3), order: e });
            }
            infos.sort(function (a, b) { return b.updatedAt - a.updatedAt || a.order - b.order; });
            var titles = [];
            for (var n = 0; n < infos.length; n++) {
                var chapters = infos[n].chapters;
                for (var c = 0; c < chapters.length; c++) {
                    var title = this._first(this._message(chapters[c]), 1);
                    if (title !== undefined) titles.push(this._title(title));
                }
            }
            return this._mangas(this._inLanguage(titles));
        },

        // Filters (by index, see getFilterList): 0 = Status, 1 = Genre
        getSearchManga: function (query, page, filters) {
            if ((page || 1) !== 1) return [];
            query = String(query === undefined || query === null ? "" : query).trim();

            // getMangaByUrl: a MANGA Plus title / viewer / share link resolves
            var link = this._parseLink(query);
            if (link) {
                var detail = this._titleDetail(link.titleId || this._titleIdOfChapter(link.chapterId));
                return detail ? [this._detailManga(detail)] : [];
            }

            var typeIndex = filters && filters[0] ? (filters[0].value | 0) : 0;
            var genreIndex = filters && filters[1] ? (filters[1].value | 0) : 0;
            var genre = GENRES[genreIndex - 1];

            // allV2 returns everything while v3 returns based on type filter
            var titles = [];
            if (query.length > 0 && genre === undefined && typeIndex === 0) {
                var all = this._success(this._api("/title_list/allV2", {}));
                var view = all ? this._first(all, 25) : undefined;
                if (view !== undefined) {
                    // AllTitlesView.allTitlesGroup -> AllTitlesGroup.titles
                    var groups = this._list(this._message(view), 1);
                    for (var g = 0; g < groups.length; g++) {
                        var list = this._list(this._message(groups[g]), 2);
                        for (var i = 0; i < list.length; i++) titles.push(this._title(list[i]));
                    }
                }
            } else {
                var v3 = this._success(this._api("/title_list/all_v3", {
                    type: TYPES[typeIndex] || TYPES[0], lang: this._langName, clang: this._langName }));
                var view3 = v3 ? this._first(v3, 35) : undefined;
                if (view3 !== undefined) {
                    // AllTitlesViewV3.titles -> AllTitlesV3Entry { title, genres }
                    var entries = this._list(this._message(view3), 3);
                    for (var e = 0; e < entries.length; e++) {
                        var ef = this._message(entries[e]);
                        if (genre !== undefined && !this._hasGenre(this._list(ef, 3), genre)) continue;
                        var title = this._first(ef, 2);
                        if (title !== undefined) titles.push(this._title(title));
                    }
                }
            }

            titles = this._inLanguage(titles);
            if (query.length > 0) {
                var needle = query.toLowerCase();
                titles = titles.filter(function (t) {
                    return t.name.toLowerCase().indexOf(needle) !== -1 ||
                        (t.author !== null && t.author.toLowerCase().indexOf(needle) !== -1);
                });
            }
            return this._mangas(titles);
        },

        getFilterList: function () {
            return [
                this._select("Status", TYPE_LABELS),
                this._select("Genre", ["All"].concat(GENRES))
            ];
        },

        // Filter descriptors are built here: the repo build script takes the
        // first quoted `name:` property in a built file as the source's name.
        _select: function (label, values) {
            return { type: "select", name: label, values: values, default: 0 };
        },

        getMangaDetails: function (id, url) {
            var manga = { url: String(url || ""), initialized: true };
            var detail = this._titleDetail(this._titleId(url));
            if (!detail) return manga;
            var full = this._detailManga(detail);
            full.url = manga.url;
            return full;
        },

        getChapterList: function (id, url) {
            var detail = this._titleDetail(this._titleId(url));
            if (!detail) return [];
            // fetchMangaUpdate: expired chapters are dropped, oldest first
            var out = [];
            for (var i = 0; i < detail.chapters.length; i++) {
                var chapter = detail.chapters[i];
                if (chapter.subTitle === null) continue;
                out.push({
                    url: "/viewer/" + chapter.chapterId,
                    name: SUBTITLE_ONLY && chapter.subTitle !== null
                        ? chapter.subTitle : chapter.name + " - " + chapter.subTitle,
                    dateUpload: chapter.startTimeStamp * second,
                    chapterNumber: this._chapterNumber(chapter.name),
                    scanlator: "MANGA Plus"
                });
            }
            out.reverse();
            return out;
        },

        getPageList: function (chapterId, url) {
            var parts = String(url || "").split("/");
            var viewer = this._viewer(parts[parts.length - 1]);
            if (!viewer) return [];
            var vf = this._message(viewer);
            var token = this._text(vf, 19);
            var out = [];
            var pages = this._list(vf, 1);
            for (var i = 0; i < pages.length; i++) {
                // MangaPlusPage.mangaPage (ads and the "next chapter" card have none)
                var mangaPage = this._first(this._message(pages[i]), 1);
                if (mangaPage === undefined) continue;
                var pf = this._message(mangaPage);
                var imageUrl = this._text(pf, 1);
                var key = this._first(pf, 5);
                if (key !== undefined) imageUrl += "#xor=" + this._utf8(key);
                out.push({ url: imageUrl, headers: { "Plus-Vw-Token": token } });
            }
            return out;
        },

        // ------------- API -------------

        // One request per second on the API host (rateLimit(1)). The session
        // token lives as long as this engine, which is one call.
        _sessionToken: null,
        _lastRequestAt: 0,
        _api: function (path, params) {
            var query = [];
            for (var key in params) query.push(key + "=" + encodeURIComponent(params[key]));
            var url = API_URL + path + (query.length ? "?" + query.join("&") : "");
            var wait = second - (Date.now() - this._lastRequestAt);
            if (this._lastRequestAt && wait > 0 && Network.sleep) Network.sleep(wait);
            this._lastRequestAt = Date.now();
            if (!this._sessionToken) {
                // A UUID from the app's secure generator: the engine's own
                // random generator is not a secure one
                this._sessionToken = Network.randomUUID();
            }
            console.log("MANGA Plus: " + url);
            var bytes = Network.getBytes(url, { "SESSION-TOKEN": this._sessionToken });
            if (typeof bytes !== "string" || !bytes.length) {
                throw new Error("MANGA Plus: " + path + " failed" +
                    (bytes && bytes.error ? ": " + bytes.error : ""));
            }
            return bytes;
        },

        // MangaPlusResponse.success as its fields; null after logging the error popup
        _success: function (bytes, context) {
            var f = this._message(bytes);
            var success = this._first(f, 1);
            if (success !== undefined) return this._message(success);
            var error = this._first(f, 2);
            var message = MESSAGES.unknown_error;
            var popup = error === undefined ? null : this._popup(this._message(error));
            if (popup) {
                if (context === "viewer" && popup.subject === NOT_FOUND_SUBJECT) message = MESSAGES.chapter_expired;
                else if (context === "detail" && popup.subject === NOT_FOUND_SUBJECT) message = MESSAGES.title_removed;
                else if (popup.body) message = popup.body;
            }
            console.log("MANGA Plus: " + message);
            return null;
        },

        // ErrorResult.langPopup(): Spanish sources get the Spanish popup
        _popup: function (errorResult) {
            var spanish = this._first(errorResult, 3);
            var popup = this._langCode === LANGUAGE_SPANISH && spanish !== undefined
                ? spanish : this._first(errorResult, 2);
            if (popup === undefined) return null;
            var f = this._message(popup);
            return { subject: this._text(f, 1), body: this._text(f, 2) };
        },

        _viewer: function (chapterId) {
            var bytes = this._api("/manga_viewer_v3", {
                chapter_id: chapterId, split: SPLIT_IMAGES ? "yes" : "no",
                img_quality: IMAGE_QUALITY, clang: this._langName });
            var success = this._success(bytes, "viewer");
            var viewer = success ? this._first(success, 10) : undefined;
            return viewer === undefined ? null : viewer;
        },

        _titleDetail: function (titleId) {
            var bytes = this._api("/title_detailV3", { title_id: titleId, clang: this._langName });
            var success = this._success(bytes, "detail");
            var data = success ? this._first(success, 8) : undefined;
            if (data === undefined) return null;
            var detail = this._detail(this._message(data));
            if (detail.title.language !== this._langCode) {
                console.log("MANGA Plus: " + MESSAGES.not_available);
                return null;
            }
            return detail;
        },

        // MANGA Plus links: /titles/<id>, /viewer/<chapter id>, /www/sns_share?title_id=<id>
        _parseLink: function (text) {
            var m = text.match(/(?:^|\/\/|[?&/])(?:mangaplus\.shueisha\.co\.jp|(?:www\.)?jumpg-webapi\.tokyo-cdn\.com)\/(?:titles\/(\d+)|viewer\/(\d+)|www\/sns_share\?(?:.*&)?title_id=(\d+))/i);
            return m ? { titleId: m[1] || m[3], chapterId: m[2] } : null;
        },

        // titleIdFromChapter(): the viewer response names its title
        _titleIdOfChapter: function (chapterId) {
            var viewer = this._viewer(chapterId);
            return viewer ? String(this._first(this._message(viewer), 9) || "") : "";
        },

        _titleId: function (url) {
            var parts = String(url || "").split("/");
            return parts[parts.length - 1];
        },

        // filterByLang(): own language only, each title once
        _inLanguage: function (titles) {
            var out = [];
            var seen = {};
            for (var i = 0; i < titles.length; i++) {
                var t = titles[i];
                if (t.titleId === 0 || t.language !== this._langCode || seen[t.titleId]) continue;
                seen[t.titleId] = true;
                out.push(t);
            }
            return out;
        },

        _mangas: function (titles) {
            var out = [];
            for (var i = 0; i < titles.length; i++) out.push(this._mangaFromTitle(titles[i]));
            return out;
        },

        _hasGenre: function (tags, name) {
            for (var i = 0; i < tags.length; i++) {
                if (this._text(this._message(tags[i]), 1) === name) return true;
            }
            return false;
        },

        // name.substringAfter("#").toFloatOrNull() ?: -1f
        _chapterNumber: function (name) {
            var at = name.indexOf("#");
            var rest = at < 0 ? name : name.substring(at + 1);
            return /^\s*[+-]?(\d+\.?\d*|\.\d+)\s*$/.test(rest) ? parseFloat(rest) : -1;
        },

        // ------------- Dto.kt -------------

        // Title.toSManga()
        _mangaFromTitle: function (title) {
            var author = title.author === null ? "" : title.author.replace(/ \/ /g, ", ");
            return {
                url: "/titles/" + title.titleId,
                title: title.name,
                author: author,
                artist: author,
                thumbnail_url: title.portraitImageUrl,
                initialized: false
            };
        },

        // Title: 1 titleId, 2 name, 3 author, 4 portraitImageUrl, 7 language
        _title: function (data) {
            var f = this._message(data);
            var author = this._first(f, 3);
            return {
                titleId: this._first(f, 1) || 0,
                name: this._text(f, 2),
                author: author === undefined ? null : this._utf8(author),
                portraitImageUrl: this._text(f, 4),
                language: this._first(f, 7) || 0
            };
        },

        // TitleDetailView: 1 title, 3 overview, 7 viewingPeriodDescription,
        // 8 nonAppearanceInfo, 28 chapterListGroup, 31 genreList, 32 titleLabels, 39 labelV2
        _detail: function (f) {
            var title = this._first(f, 1);
            var chapters = [];
            var groups = this._list(f, 28);
            for (var g = 0; g < groups.length; g++) {
                // ChapterListGroup: 2 firstChapterList + 4 lastChapterList
                var gf = this._message(groups[g]);
                var lists = this._list(gf, 2).concat(this._list(gf, 4));
                for (var i = 0; i < lists.length; i++) chapters.push(this._chapter(lists[i]));
            }
            var genres = [];
            var tags = this._list(f, 31);
            for (var t = 0; t < tags.length; t++) genres.push(this._text(this._message(tags[t]), 1));
            var labels = this._first(f, 32);
            var labelV2 = this._first(f, 39);
            var magazine = "";
            if (labelV2 !== undefined) magazine = MAGAZINES[this._first(this._message(labelV2), 1)] || "";
            return {
                title: this._title(title === undefined ? "" : title),
                overview: this._text(f, 3),
                viewingPeriodDescription: this._text(f, 7),
                nonAppearanceInfo: this._text(f, 8),
                chapters: chapters,
                genres: genres,
                releaseSchedule: labels === undefined ? 0 : (this._first(this._message(labels), 1) || 0),
                magazine: magazine
            };
        },

        // TitleDetailView.toSManga()
        _detailManga: function (detail) {
            var manga = this._mangaFromTitle(detail.title);
            manga.initialized = true;
            manga.description = [detail.overview, detail.viewingPeriodDescription]
                .filter(function (text) { return text.length > 0; }).join("\n\n");
            manga.genre = detail.genres.concat(detail.magazine ? [detail.magazine] : [])
                .filter(function (text) { return text.length > 0; }).join(", ");
            var schedule = detail.releaseSchedule;
            if (schedule === SCHEDULE_COMPLETED || schedule === SCHEDULE_ONE_SHOT) manga.status = 2;
            else if (schedule === SCHEDULE_HIATUS) manga.status = 6;
            else manga.status = HIATUS_REGEX.test(detail.nonAppearanceInfo) ? 6 : 1;
            return manga;
        },

        // Chapter: 2 chapterId, 3 name, 4 subTitle (absent once expired), 6 startTimeStamp
        _chapter: function (data) {
            var f = this._message(data);
            var subTitle = this._first(f, 4);
            return {
                chapterId: this._first(f, 2) || 0,
                name: this._text(f, 3),
                subTitle: subTitle === undefined ? null : this._utf8(subTitle),
                startTimeStamp: this._first(f, 6) || 0
            };
        },

        // ------------- protobuf wire format -------------

        _varint: function (data, cursor) {
            var value = 0;
            var weight = 1;
            var byte;
            do {
                if (cursor.p >= data.length) throw new Error("protobuf: truncated");
                byte = data.charCodeAt(cursor.p++);
                value += (byte & 0x7f) * weight;
                weight *= 128;
            } while (byte & 0x80);
            return value;
        },

        // Every field of one message as { n: field, w: wire type, v } — v is
        // the varint for wire type 0 and the raw bytes otherwise
        _message: function (data) {
            var out = [];
            var cursor = { p: 0 };
            while (cursor.p < data.length) {
                var key = this._varint(data, cursor);
                var field = Math.floor(key / 8);
                var wire = key % 8;
                var value;
                if (wire === 0) {
                    value = this._varint(data, cursor);
                } else {
                    var size = wire === 1 ? 8 : wire === 5 ? 4 : wire === 2 ? this._varint(data, cursor) : -1;
                    if (size < 0) throw new Error("protobuf: wire type " + wire);
                    if (cursor.p + size > data.length) throw new Error("protobuf: truncated");
                    value = data.slice(cursor.p, cursor.p + size);
                    cursor.p += size;
                }
                out.push({ n: field, w: wire, v: value });
            }
            return out;
        },

        _list: function (fields, number) {
            var out = [];
            for (var i = 0; i < fields.length; i++) {
                if (fields[i].n === number) out.push(fields[i].v);
            }
            return out;
        },

        _first: function (fields, number) {
            for (var i = 0; i < fields.length; i++) {
                if (fields[i].n === number) return fields[i].v;
            }
            return undefined;
        },

        // A string field as text, "" when absent
        _text: function (fields, number) {
            var value = this._first(fields, number);
            return value === undefined ? "" : this._utf8(value);
        },

        // UTF-8 bytes (as a binary string) -> JS string
        _utf8: function (bytes) {
            var out = [];
            var i = 0;
            var n = bytes.length;
            while (i < n) {
                var c = bytes.charCodeAt(i++);
                if (c < 0x80) {
                    out.push(c);
                } else if (c >= 0xc0 && c < 0xe0 && i < n) {
                    out.push(((c & 0x1f) << 6) | (bytes.charCodeAt(i++) & 0x3f));
                } else if (c >= 0xe0 && c < 0xf0 && i + 1 < n) {
                    out.push(((c & 0x0f) << 12) | ((bytes.charCodeAt(i++) & 0x3f) << 6) | (bytes.charCodeAt(i++) & 0x3f));
                } else if (c >= 0xf0 && c < 0xf8 && i + 2 < n) {
                    var cp = ((c & 0x07) << 18) | ((bytes.charCodeAt(i++) & 0x3f) << 12) |
                        ((bytes.charCodeAt(i++) & 0x3f) << 6) | (bytes.charCodeAt(i++) & 0x3f);
                    out.push(0xd800 + ((cp - 0x10000) >> 10), 0xdc00 + ((cp - 0x10000) & 0x3ff));
                } else {
                    out.push(0xfffd);
                }
            }
            return String.fromCharCode.apply(String, out);
        }
    };

    return T;
}


/**
 * MihonQT Extension
 * name: MANGA Plus by SHUEISHA (Brazilian Portuguese)
 * pkg: pt-BR.mangaplus
 * version: 1.6.69
 * code: 69
 * nsfw: 0
 * template: mangaplus
 */

/* global mangaplusTemplate */

// src/all/mangaplus, Brazilian Portuguese. The API lives on
// jumpg-webapi.tokyo-cdn.com, not on the base URL's host: mark the source
// Trusted in More > Extensions.
var source = mangaplusTemplate({
    name: "MANGA Plus by SHUEISHA (Brazilian Portuguese)",
    id: 1002064,
    pkg: "pt-BR.mangaplus",
    lang: "pt-BR"
});
