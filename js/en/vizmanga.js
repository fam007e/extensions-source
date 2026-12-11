/**
 * MihonQT Extension
 * name: VIZ Manga
 * pkg: en.vizmanga
 * version: 1.6.31
 * code: 31
 * nsfw: 0
 * template: viz
 */

/* global vizTemplate */

// src/en/vizshonenjump, "VIZ Manga": the VIZ Manga chapter library on viz.com
// (same Android extension as VIZ Shonen Jump, its second source).
// Geo-restricted — it only loads from regions the service sells in.
// Free chapters read; locked ones need a subscription the app cannot log into.
var source = vizTemplate({
    name: "VIZ Manga",
    id: 1002071,
    pkg: "en.vizmanga",
    lang: "en",
    service: "vizmanga",
    category: "VmChapterSeries"
});
