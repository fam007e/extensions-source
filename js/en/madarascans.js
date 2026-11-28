/**
 * MihonQT Extension
 * name: Madara Scans
 * pkg: en.madarascans
 * version: 1.6.7
 * code: 7
 * nsfw: 0
 * template: mangathemesia
 */
/* global mangathemesiaTemplate */

var source = mangathemesiaTemplate({
    name: "Madara Scans",
    id: 1002038,
    pkg: "en.madarascans",
    lang: "en",
    baseUrl: "https://madarascans.net",
    // Madarascans.kt (MangaThemesia, not the Madara WordPress theme despite
    // the name): mangaUrlDirectory = "/series" and the default hidden
    // paid-chapter preference, which the template's lockedMarkers covers.
    mangaPath: "/series"
});
