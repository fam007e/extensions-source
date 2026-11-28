/**
 * MihonQT Extension
 * name: Timeless Toons
 * pkg: en.timelesstoons
 * version: 1.6.27
 * code: 27
 * nsfw: 0
 * template: keyoapp
 */
/* global keyoappTemplate */

var source = keyoappTemplate({
    name: "Timeless Toons",
    id: 1002048,
    pkg: "en.timelesstoons",
    lang: "en",
    baseUrl: "https://timelesstoons.org",
    // Timelesstoons.kt: popular is the homepage "Trending" section
    // (plain .group cards there) and latest cards carry .latest-poster.
    popularSelector: ".group",
    latestSelector: "div.grid > div.group.latest-poster"
});
