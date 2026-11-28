/**
 * MihonQT Extension
 * name: Manhua Plus
 * pkg: en.manhuaplus
 * version: 1.6.69
 * code: 69
 * nsfw: 0
 * template: madara
 */
/* global madaraTemplate */

var source = madaraTemplate({
    name: "Manhua Plus",
    id: 1002014,
    pkg: "en.manhuaplus",
    lang: "en",
    baseUrl: "https://manhuaplus.com"
    // ManhuaPlus.kt: filterNonMangaItems = false (admin-ajax browse only, the
    // template's GET archive is unaffected) and
    // pageListParseSelector = ".read-container img". Chapter pages here have a
    // standard .reading-content with the content images, which the template's
    // fallback selector picks up (the site logo sits outside it).
});
