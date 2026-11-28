/**
 * MihonQT Extension
 * name: MangaRead.org
 * pkg: en.mangareadorg
 * version: 1.6.64
 * code: 64
 * nsfw: 1
 * template: madara
 */
/* global madaraTemplate */

var source = madaraTemplate({
    name: "MangaRead.org",
    id: 1002017,
    pkg: "en.mangareadorg",
    lang: "en",
    baseUrl: "https://www.mangaread.org",
    // MangaReadOrg.kt: chapterMode = MangaAjax (template default) and
    // chapterDateFormat = "dd.MM.yyy" — the template parses dotted dates
    // day-first when both sides are <= 12.
    dateDayFirst: true
});
