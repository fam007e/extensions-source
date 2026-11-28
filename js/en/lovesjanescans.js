/**
 * MihonQT Extension
 * name: Lovesjane Scans
 * pkg: en.lovesjanescans
 * version: 1.6.62
 * code: 62
 * nsfw: 0
 * template: madara
 */
/* global madaraTemplate */

var source = madaraTemplate({
    name: "Lovesjane Scans",
    id: 1002012,
    pkg: "en.lovesjanescans",
    lang: "en",
    baseUrl: "https://lovesjane.site",
    // LovesjaneScans.kt: chapterMode = MangaAjaxPaginated — the template
    // pages /ajax/chapters/ with ?t=N until the last chapter repeats.
    chapterPaginated: true
});
