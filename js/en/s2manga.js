/**
 * MihonQT Extension
 * name: S2Manga
 * pkg: en.s2manga
 * version: 1.6.66
 * code: 66
 * nsfw: 1
 * template: madara
 */
/* global madaraTemplate */

var source = madaraTemplate({
    name: "S2Manga",
    id: 1002019,
    pkg: "en.s2manga",
    lang: "en",
    baseUrl: "https://s2read.com"
    // S2Manga.kt only trims imageFromElement results, which the template's
    // absUrl() already does before use.
});
