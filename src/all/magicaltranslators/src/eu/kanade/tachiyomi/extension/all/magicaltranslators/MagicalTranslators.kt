package eu.kanade.tachiyomi.extension.all.magicaltranslators

import eu.kanade.tachiyomi.multisrc.guya.Guya
import keiyoushi.annotation.Source
import keiyoushi.source.model.MangasPage

@Source
abstract class MagicalTranslators : Guya() {
    override fun filterMangas(mangasPage: MangasPage): MangasPage = when (lang) {
        "en" -> MangasPage(
            mangasPage.mangas.filterNot { it.url.endsWith("-ES") || it.url.endsWith("-PL") },
            mangasPage.hasNextPage,
        )
        "es" -> MangasPage(
            mangasPage.mangas.filter { it.url.endsWith("-ES") },
            mangasPage.hasNextPage,
        )
        "pl" -> MangasPage(
            mangasPage.mangas.filter { it.url.endsWith("-PL") },
            mangasPage.hasNextPage,
        )
        else -> throw IllegalArgumentException("Unknown language: $lang")
    }
}
