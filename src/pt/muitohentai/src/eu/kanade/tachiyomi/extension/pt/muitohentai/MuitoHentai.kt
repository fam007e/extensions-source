package eu.kanade.tachiyomi.extension.pt.muitohentai

import eu.kanade.tachiyomi.source.model.FilterList
import keiyoushi.annotation.Source
import keiyoushi.network.Fetch
import keiyoushi.network.fetch
import keiyoushi.network.get
import keiyoushi.network.rateLimit
import keiyoushi.source.KeiSource
import keiyoushi.source.model.MangasPage
import keiyoushi.source.model.Page
import keiyoushi.source.model.SChapter
import keiyoushi.source.model.SManga
import keiyoushi.source.model.SMangaUpdate
import keiyoushi.source.model.getUrlWithoutDomain
import keiyoushi.utils.asJsoup
import keiyoushi.utils.parseAs
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import org.jsoup.nodes.Document
import org.jsoup.nodes.Element
import kotlin.time.Duration.Companion.seconds

@Source
abstract class MuitoHentai : KeiSource() {

    override fun OkHttpClient.Builder.configureClient() = rateLimit(1, 2.seconds)

    // The source does not have a popular list page, so we use the list instead.
    private suspend fun fetchMangaList(page: Int): Document {
        val referer = if (page == 1) baseUrl else "$baseUrl/mangas/${page - 1}"
        val pageStr = if (page != 1) page.toString() else ""
        return client.get("$baseUrl/mangas/$pageStr", Fetch.DOCUMENT.from(referer)).asJsoup()
    }

    override suspend fun getPopularMangaList(page: Int): MangasPage {
        val document = fetchMangaList(page)
        val mangas = document.select("#archive-content article.tvshows").map { popularMangaFromElement(it) }
        val hasNextPage = document.selectFirst("#paginacao a:last-child:contains(»)") != null
        return MangasPage(mangas, hasNextPage)
    }

    private fun popularMangaFromElement(element: Element): SManga = SManga(
        url = getUrlWithoutDomain(element.selectFirst("a")!!.absUrl("href")),
        title = element.selectFirst("div.data h3 a")!!.text(),
        thumbnailUrl = element.selectFirst("div.poster img")!!.attr("abs:src"),
    )

    override suspend fun getLatestMangaList(page: Int): MangasPage {
        val document = fetchMangaList(page)
        val mangas = document.select("ul.lancamento-cap2 > li").map { latestUpdatesFromElement(it) }
        val hasNextPage = document.selectFirst("#paginacao a:last-child:contains(»)") != null
        return MangasPage(mangas, hasNextPage)
    }

    private fun latestUpdatesFromElement(element: Element): SManga = SManga(
        url = getUrlWithoutDomain(element.selectFirst("a")!!.absUrl("href")),
        title = element.selectFirst("h2")!!.text(),
        thumbnailUrl = element.selectFirst("div.capaMangaHentai img")!!.attr("abs:src"),
    )

    override suspend fun getSearchMangaList(page: Int, query: String, filters: FilterList): MangasPage {
        val searchUrl = "$baseUrl/buscar-manga/".toHttpUrl().newBuilder()
            .addQueryParameter("q", query)
            .build()

        val document = client.get(searchUrl, Fetch.DOCUMENT).asJsoup()
        val mangas = document.select("#archive-content article.tvshows").map { popularMangaFromElement(it) }
        return MangasPage(mangas, false)
    }

    override suspend fun getMangaUpdate(
        manga: SManga,
        chapters: List<SChapter>,
        fetchDetails: Boolean,
        fetchChapters: Boolean,
    ): SMangaUpdate {
        val document = client.get(getMangaUrl(manga), Fetch.DOCUMENT).asJsoup()

        val updatedManga = SManga(
            url = manga.url,
            title = manga.title,
            author = document.selectFirst("div:has(strong:contains(Autor))")?.ownText(),
            genres = document.select("a.genero_btn").map {
                it.text().replaceFirstChar { ch -> ch.titlecase() }
            },
            description = document.selectFirst("div.backgroundpost:contains(Sinopse)")?.ownText(),
            thumbnailUrl = document.selectFirst("#capaAnime img")?.attr("abs:src"),
        )

        val chapterList = document.select("div.backgroundpost:contains(Capítulos de) h3 > a")
            .map { chapterFromElement(it) }
            .reversed()

        return SMangaUpdate(updatedManga, chapterList)
    }

    private fun chapterFromElement(element: Element): SChapter = SChapter(
        url = getUrlWithoutDomain(element.absUrl("href")),
        name = element.ownText(),
    )

    override suspend fun getPageList(chapter: SChapter): List<Page> {
        val referer = "$baseUrl${chapter.url}".substringBeforeLast("/")
        val document = client.get(baseUrl + chapter.url, Fetch.DOCUMENT.from(referer)).asJsoup()
        return document.selectFirst("script:containsData(numeroImgAtual)")
            ?.data()
            ?.substringAfter("var arr = ")
            ?.substringBefore(";")
            ?.parseAs<List<String>>()
            ?.mapIndexed { i, url ->
                Page(i, url = document.location(), imageUrl = url)
            }
            .orEmpty()
    }

    override fun getImageRequest(page: Page): Request = super.getImageRequest(page).newBuilder()
        .fetch(Fetch.IMAGE.from(page.url))
        .build()
}
