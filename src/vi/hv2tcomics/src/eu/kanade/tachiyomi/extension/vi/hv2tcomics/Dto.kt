package eu.kanade.tachiyomi.extension.vi.hv2tcomics

import keiyoushi.source.model.SChapter
import keiyoushi.source.model.SManga
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlin.time.Instant

@Serializable
class ComicListResponse(
    val data: List<ComicListItem>,
    val meta: PaginationMetadata,
)

@Serializable
class PaginationMetadata(
    val total: Int,
    val page: Int,
    val limit: Int,
    @SerialName("total_pages") val totalPages: Int,
)

@Serializable
class ComicListItem(
    val id: Int,
    val title: String,
    val slug: String,
    @SerialName("cover_image") val coverImage: String,
    val status: String,
    @SerialName("new_until") val newUntil: String?,
    val chapters: List<ChapterDto> = emptyList(),
)

@Serializable
class ComicDetailResponse(val data: ComicDetailDto)

@Serializable
class ComicDetailDto(
    val id: Int,
    val title: String,
    val slug: String,
    @SerialName("cover_image") val coverImage: String,
    val status: String,
    val author: String?,
    val translator: String?,
    @SerialName("other_names") val otherNames: String?,
    val description: String?,
    @SerialName("view_count") val viewCount: Int = 0,
    @SerialName("follower_count") val followerCount: Int = 0,
    val tags: List<TagDto> = emptyList(),
    val chapters: List<ChapterDto> = emptyList(),
)

@Serializable
class ChapterDto(
    val id: Int,
    val title: String?,
    val slug: String,
    @SerialName("chapter_number") val chapterNumber: Double,
    val price: Int = 0,
    @SerialName("view_count") val viewCount: Int = 0,
    @SerialName("created_at") val createdAt: String?,
    @SerialName("published_at") val publishedAt: String?,
)

@Serializable
class TagDto(
    val id: Int,
    val name: String,
    val slug: String,
)

@Serializable
class TagResponse(
    val data: List<TagDto>,
)

@Serializable
class TranslatorResponse(
    val data: List<String>,
)

fun ComicListItem.toSManga(): SManga = SManga(
    url = slug,
    title = title,
    thumbnailUrl = coverImage,
    status = when (status) {
        "ONGOING" -> SManga.Status.ONGOING
        "COMPLETED" -> SManga.Status.COMPLETED
        else -> SManga.Status.ONGOING
    },
)

fun ComicDetailDto.toSManga(): SManga = SManga(
    url = slug,
    title = title,
    thumbnailUrl = coverImage,
    author = author,
    genres = tags.map { it.name },
    description = description,
    status = when (status) {
        "ONGOING" -> SManga.Status.ONGOING
        "COMPLETED" -> SManga.Status.COMPLETED
        else -> SManga.Status.ONGOING
    },
)

fun ChapterDto.toSChapter(mangaSlug: String): SChapter = SChapter(
    url = "$mangaSlug/$slug",
    name = buildString {
        if (price > 0) append("🔒 ")
        if (chapterNumber == -1.0) {
            append("Oneshot")
        } else {
            append("Chương ")
            append(chapterNumber.toString().removeSuffix(".0"))
        }
        title?.takeIf { it.isNotEmpty() }?.let {
            append(" - ")
            append(it)
        }
    },
    dateUpload = publishedAt?.let(Instant::parseOrNull)?.toEpochMilliseconds()
        ?: createdAt?.let(Instant::parseOrNull)?.toEpochMilliseconds()
        ?: 0L,
)

@Serializable
class FilterData(
    val tags: List<TagOption> = emptyList(),
    val translators: List<TranslatorOption> = emptyList(),
)
