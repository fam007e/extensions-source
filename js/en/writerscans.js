/**
 * MihonQT Extension
 * name: Writers' Scans
 * pkg: en.writerscans
 * version: 1.6.26
 * code: 26
 * nsfw: 0
 * template: keyoapp
 */
/* global keyoappTemplate */

var source = keyoappTemplate({
    name: "Writers' Scans",
    id: 1002049,
    pkg: "en.writerscans",
    lang: "en",
    baseUrl: "https://writerscans.com"
    // Writerscans.kt: popular cards are .group.overflow-hidden (no grid
    // token) — covered by the template's fallback selector.
});
