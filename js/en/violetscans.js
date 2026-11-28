/**
 * MihonQT Extension
 * name: Violet Scans
 * pkg: en.violetscans
 * version: 1.6.8
 * code: 8
 * nsfw: 0
 * template: mangathemesia
 */
/* global mangathemesiaTemplate */

var source = mangathemesiaTemplate({
    name: "Violet Scans",
    id: 1002041,
    pkg: "en.violetscans",
    lang: "en",
    baseUrl: "https://violetmanga.com",
    // Violetscans.kt: mangaUrlDirectory = "/comics", novel entries carry a
    // .novelabel class that Kotlin's ":not(:has(.novelabel))" search
    // selector excludes, and alt names live in a dedicated block.
    mangaPath: "/comics",
    searchExcludeClass: "novelabel",
    altSelector: ".alternative .desktop-titles"
});
