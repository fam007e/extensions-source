/**
 * MihonQT Extension
 * name: TritiniaScans
 * pkg: en.tritiniascans
 * version: 1.6.65
 * code: 65
 * nsfw: 0
 * template: madara
 */
/* global madaraTemplate */

var source = madaraTemplate({
    name: "TritiniaScans",
    id: 1002021,
    pkg: "en.tritiniascans",
    lang: "en",
    baseUrl: "https://tritinia.org"
    // TritiniaScans.kt only overrides chapterMode (MangaAjax, the template
    // default). Manga URLs here are UUID slugs; the chapter ajax is derived
    // from the manga URL, which the template already does.
});
