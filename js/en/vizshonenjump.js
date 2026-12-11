/**
 * MihonQT Extension
 * name: VIZ Shonen Jump
 * pkg: en.vizshonenjump
 * version: 1.6.31
 * code: 31
 * nsfw: 0
 * template: viz
 */

/* global vizTemplate */

// src/en/vizshonenjump, "VIZ Shonen Jump": the Shonen Jump chapter library on
// viz.com. Geo-restricted — it only loads from regions the service sells in.
// Free chapters read; locked ones need a subscription the app cannot log into.
var source = vizTemplate({
    name: "VIZ Shonen Jump",
    id: 1002070,
    pkg: "en.vizshonenjump",
    lang: "en",
    service: "shonenjump",
    category: "SjChapterSeries"
});
