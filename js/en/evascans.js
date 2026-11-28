/**
 * MihonQT Extension
 * name: Eva Scans
 * pkg: en.evascans
 * version: 1.6.7
 * code: 7
 * nsfw: 0
 * template: mangathemesia
 */
/* global mangathemesiaTemplate */

var source = mangathemesiaTemplate({
    name: "Eva Scans",
    id: 1002035,
    pkg: "en.evascans",
    lang: "en",
    baseUrl: "https://evascans.net",
    // Evascans.kt: mangaUrlDirectory = "/series", alt names live in a
    // dedicated block, and coin-locked chapters are hidden by default.
    mangaPath: "/series",
    altSelector: ".desktop-titles"
});
