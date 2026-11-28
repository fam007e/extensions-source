/**
 * MihonQT Extension
 * name: KSGroupScans
 * pkg: en.ksgroupscans
 * version: 1.6.61
 * code: 61
 * nsfw: 1
 * template: madara
 */
/* global madaraTemplate */

var source = madaraTemplate({
    name: "KSGroupScans",
    id: 1002010,
    pkg: "en.ksgroupscans",
    lang: "en",
    baseUrl: "https://ksgroupscans.com"
    // KSGroupScans.kt only overrides chapterMode (MangaAjax, the template
    // default) — everything else is stock Madara.
});
