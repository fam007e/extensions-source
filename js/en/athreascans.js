/**
 * MihonQT Extension
 * name: Athrea Scans
 * pkg: en.athreascans
 * version: 1.6.5
 * code: 5
 * nsfw: 1
 * template: mangathemesia
 */
/* global mangathemesiaTemplate */

var source = mangathemesiaTemplate({
    name: "Athrea Scans",
    id: 1002033,
    pkg: "en.athreascans",
    lang: "en",
    baseUrl: "https://athreascans.com"
    // Athreascans.kt hides coin-locked chapters via a ":not(:has(...))"
    // selector; the template's lockedMarkers row check covers the same
    // [data-athlc-amount] marker (rate limit is an Android-only concern).
});
