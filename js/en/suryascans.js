/**
 * MihonQT Extension
 * name: Genz Toons
 * pkg: en.suryascans
 * version: 1.6.59
 * code: 59
 * nsfw: 0
 * template: keyoapp
 */
/* global keyoappTemplate */

var source = keyoappTemplate({
    name: "Genz Toons",
    id: 1002050,
    pkg: "en.suryascans",
    lang: "en",
    baseUrl: "https://genztoons.org",
    // GenzToons.kt (dir suryascans): the homepage carousel is a fixed
    // top list, so popular uses the paginated /series listing.
    popularMode: "search"
});
