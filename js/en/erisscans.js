/**
 * MihonQT Extension
 * name: Eris Scans
 * pkg: en.erisscans
 * version: 1.6.26
 * code: 26
 * nsfw: 1
 * template: keyoapp
 */
/* global keyoappTemplate */

var source = keyoappTemplate({
    name: "Eris Scans",
    id: 1002047,
    pkg: "en.erisscans",
    lang: "en",
    baseUrl: "https://erisscans.com",
    // Erisscans.kt: the label/value divs carry alt="<label>" instead of
    // sibling divs (altNameSelector alt block still standard).
    labelAttr: "alt"
});
