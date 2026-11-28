/**
 * MihonQT Extension
 * name: Toonizy
 * pkg: en.toonizy
 * version: 1.6.62
 * code: 62
 * nsfw: 1
 * template: madara
 */
/* global madaraTemplate */

var source = madaraTemplate({
    name: "Toonizy",
    id: 1002020,
    pkg: "en.toonizy",
    lang: "en",
    baseUrl: "https://toonizy.com",
    // Toonizy.kt: mangaSubString = "webtoon",
    // mangaDetailsSelectorTitle = ".post-content h3" (this theme renders the
    // title outside div.post-title), and chapterDateFormat = "MMM d, yy",
    // which the template's two-digit-year branch handles.
    mangaPath: "/webtoon",
    titleSelector: "div.post-content h3"
});
