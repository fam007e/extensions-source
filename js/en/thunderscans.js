/**
 * MihonQT Extension
 * name: Thunder Scans
 * pkg: en.thunderscans
 * version: 1.6.3
 * code: 3
 * nsfw: 0
 * template: mangathemesia
 */
/* global mangathemesiaTemplate */

var source = mangathemesiaTemplate({
    name: "Thunder Scans",
    id: 1002040,
    pkg: "en.thunderscans",
    lang: "en",
    baseUrl: "https://en-thunderscans.com",
    // Thunderscans.kt: mangaUrlDirectory = "/comics", a browse-title
    // selector override (the template falls back to the anchor text when
    // the title attribute is missing), and the default hidden paid
    // chapters.
    mangaPath: "/comics"
});
