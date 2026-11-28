/**
 * MihonQT Extension
 * name: KokoMangas
 * pkg: en.wearehunger
 * version: 1.6.63
 * code: 63
 * nsfw: 1
 * template: madara
 */
/* global madaraTemplate */

var source = madaraTemplate({
    name: "KokoMangas",
    id: 1002022,
    pkg: "en.wearehunger",
    lang: "en",
    baseUrl: "https://kokomangas.com"
    // Wearehunger.kt only overrides chapterMode (MangaAjax, the template
    // default). The site hides author/genre/status summary blocks from
    // guests; details still resolve title/description/cover.
});
