package com.tuktuk24.lisbon

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.LocalTime
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import kotlin.math.roundToInt

data class Stop(val time: String, val title: String, val detail: String)

/** One duration a guest can choose, with its own price. */
data class TourOption(val id: String, val label: String, val minutes: Int, val price: Double, val salePrice: Double?) {
    val current get() = salePrice ?: price
}

data class Tour(
    val id: String,
    val slug: String,
    val title: String,
    val category: String,
    val duration: String,
    val price: Double,
    val salePrice: Double?,
    val perPerson: Boolean,
    val image: String,
    val tagline: String,
    val description: String,
    val highlights: List<String>,
    val itinerary: List<Stop>,
    val included: List<String>,
    val notIncluded: List<String>,
    val options: List<TourOption>,
) {
    /** The name before the dash; the rest repeats the duration. */
    val shortTitle get() = title.substringBefore(" – ").trim()
    val length: String
        get() = if (options.isEmpty()) duration
        else listOf(options.minBy { it.minutes }.label, options.maxBy { it.minutes }.label).distinct()
            .joinToString(" to ").replace(Regex("^(\\S+) (\\w+) to (\\S+ \\2)$"), "$1 to $3")
    val fromPrice get() = options.minOfOrNull { it.current } ?: salePrice ?: price
    val oldPrice: Double?
        get() = if (options.isEmpty()) price.takeIf { salePrice != null }
        else options.minBy { it.current }.let { o -> o.price.takeIf { o.salePrice != null } }
    val minGuests get() = if (perPerson) 2 else 1
}

data class MeetupPoint(val id: String, val name: String, val address: String, val mapUrl: String)
data class Faq(val question: String, val answer: String)
data class Tier(val minGuests: Int, val percent: Double)

data class Settings(
    val phone: String = "+351 922 024 690",
    val whatsapp: String = "351922024690",
    val email: String = "tuktuklisbon24@gmail.com",
    val pickupFeeCents: Int = 2000,
    val cutoffHours: Int = 3,
    val groupDiscount: Boolean = false,
    val tiers: List<Tier> = emptyList(),
)

data class Catalog(
    val tours: List<Tour>,
    val points: List<MeetupPoint>,
    val faqs: List<Faq>,
    val settings: Settings,
)

const val MAX_GUESTS = 20
val LISBON: ZoneId = ZoneId.of("Europe/Lisbon")

data class Quote(val guestsCents: Int, val groupDiscountCents: Int, val pickupCents: Int) {
    val totalCents get() = guestsCents - groupDiscountCents + pickupCents
}

/** Same sums as the website (src/lib/pricing.ts). The server always has the last word. */
fun quote(perPerson: Double, guests: Int, isPerPerson: Boolean, pickup: Boolean, s: Settings): Quote {
    val base = (perPerson * 100 * (if (isPerPerson) guests else 1)).roundToInt()
    val pct = if (isPerPerson && s.groupDiscount) {
        s.tiers.filter { guests >= it.minGuests }.maxOfOrNull { it.percent } ?: 0.0
    } else 0.0
    return Quote(base, (base * pct / 100).roundToInt(), if (pickup) s.pickupFeeCents else 0)
}

/** True when a tour at this Lisbon time starts too soon, or has already started. */
fun isTooSoon(date: LocalDate, time: String, hours: Int, now: LocalDateTime = LocalDateTime.now(LISBON)) =
    ChronoUnit.MINUTES.between(now, LocalDateTime.of(date, LocalTime.parse(time))) < hours * 60L

fun euros(cents: Int): String =
    if (cents % 100 == 0) "€${cents / 100}" else "€%d.%02d".format(cents / 100, cents % 100)

/** Names are typed by hand in the admin panel: "Museum , Alfama" reads better as "Museum, Alfama". */
fun tidy(text: String) = text.replace(Regex("\\s*,\\s*"), ", ").trim()

fun euros(value: Double) = euros((value * 100).roundToInt())

/** A booking made or added on this phone. */
data class Trip(
    val id: String,
    val sessionId: String?,
    val email: String,
    val tourSlug: String,
    val title: String,
    val date: String?,
    val time: String?,
    val guests: Int,
    val totalCents: Int,
    val pickup: String,
    val pickupAddress: String,
    val payment: String,
    val status: String,
    val payUrl: String?,
) {
    val reference get() = id.take(8).uppercase()
    val paid get() = payment == "paid" || payment == "deposit_paid"
    val cancelled get() = status == "cancelled"

    fun toJson() = JSONObject().apply {
        put("id", id); put("sessionId", sessionId); put("email", email); put("tourSlug", tourSlug)
        put("title", title); put("date", date); put("time", time); put("guests", guests)
        put("totalCents", totalCents); put("pickup", pickup); put("pickupAddress", pickupAddress)
        put("payment", payment); put("status", status); put("payUrl", payUrl)
    }

    companion object {
        fun from(o: JSONObject) = Trip(
            o.text("id"), o.textOrNull("sessionId"), o.text("email"), o.text("tourSlug"), o.text("title"),
            o.textOrNull("date"), o.textOrNull("time"), o.optInt("guests"), o.optInt("totalCents"),
            o.text("pickup"), o.text("pickupAddress"), o.text("payment"), o.text("status"), o.textOrNull("payUrl"),
        )
    }
}

fun JSONObject.textOrNull(key: String): String? = if (isNull(key)) null else optString(key).ifBlank { null }
fun JSONObject.text(key: String) = textOrNull(key).orEmpty()
fun JSONObject.numberOrNull(key: String): Double? = if (isNull(key)) null else optDouble(key).takeUnless { it.isNaN() }
fun JSONArray?.objects(): List<JSONObject> = this?.let { a -> (0 until a.length()).mapNotNull { a.optJSONObject(it) } }.orEmpty()
private fun JSONArray?.strings(): List<String> =
    this?.let { a -> (0 until a.length()).map { a.optString(it) }.filter { it.isNotBlank() } }.orEmpty()

/** A sale price only counts when it is really lower. */
private fun sale(price: Double, sale: Double?) = sale?.takeIf { it > 0 && it < price }

fun parseCatalog(o: JSONObject): Catalog {
    val options = o.optJSONArray("options").objects().groupBy({ it.text("tour_id") }) {
        val price = it.numberOrNull("price") ?: 0.0
        TourOption(it.text("id"), it.text("duration_label"), it.optInt("duration_minutes"), price, sale(price, it.numberOrNull("sale_price")))
    }
    val tours = o.optJSONArray("tours").objects().map {
        val price = it.numberOrNull("price_from") ?: 0.0
        Tour(
            id = it.text("id"), slug = it.text("slug"), title = it.text("title"), category = it.text("category"),
            duration = it.text("duration"), price = price, salePrice = sale(price, it.numberOrNull("sale_price")),
            perPerson = it.optBoolean("per_person_pricing", true), image = it.text("image_url"),
            tagline = it.text("tagline"), description = it.text("description"),
            highlights = it.optJSONArray("highlights").strings(),
            itinerary = it.optJSONArray("itinerary").objects().map { s -> Stop(s.text("time"), s.text("title"), s.text("detail")) },
            included = it.optJSONArray("included").strings(), notIncluded = it.optJSONArray("not_included").strings(),
            options = options[it.text("id")].orEmpty(),
        )
    }
    val s = o.optJSONArray("settings").objects().firstOrNull()
    val d = Settings()
    return Catalog(
        tours = tours,
        points = o.optJSONArray("points").objects().map { MeetupPoint(it.text("id"), it.text("name"), it.text("address"), it.text("map_url")) },
        faqs = o.optJSONArray("faqs").objects().map { Faq(it.text("question"), it.text("answer")) },
        settings = if (s == null) d else Settings(
            phone = s.textOrNull("contact_phone") ?: d.phone,
            whatsapp = (s.textOrNull("whatsapp_phone") ?: d.whatsapp).filter(Char::isDigit),
            email = s.textOrNull("contact_email") ?: d.email,
            pickupFeeCents = s.optInt("hotel_pickup_fee_cents", d.pickupFeeCents),
            cutoffHours = s.optInt("booking_cutoff_hours", d.cutoffHours),
            groupDiscount = s.optBoolean("group_discount_enabled", true),
            tiers = s.optJSONArray("group_discount_tiers").objects().map { Tier(it.optInt("min_guests"), it.optDouble("percent", 0.0)) },
        ),
    )
}
