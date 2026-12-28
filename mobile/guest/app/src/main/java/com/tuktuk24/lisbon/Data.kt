package com.tuktuk24.lisbon

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/** An error whose message can be shown to the guest. */
class GuestError(message: String, val siteUnavailable: Boolean = false) : Exception(message)

private const val OFFLINE = "No internet connection. Please check it and try again."

private fun open(url: String, timeout: Int) = (URL(url).openConnection() as HttpURLConnection).apply {
    connectTimeout = 10_000
    readTimeout = timeout
    setRequestProperty("Accept", "application/json")
}

private fun HttpURLConnection.body(): String =
    (if (responseCode < 400) inputStream else errorStream)?.bufferedReader()?.use { it.readText() }.orEmpty()

class Data(context: Context) {
    private val cache = File(context.filesDir, "catalog.json")
    private val prefs = context.getSharedPreferences("guest", Context.MODE_PRIVATE)

    // ---- Tours, straight from the same public lists the website shows ----

    private fun table(path: String): JSONArray {
        val c = open("${BuildConfig.CATALOG}/$path", 15_000)
        try {
            c.setRequestProperty("apikey", BuildConfig.CATALOG_KEY)
            val body = c.body()
            if (c.responseCode != 200) throw IOException("HTTP ${c.responseCode}")
            return JSONArray(body)
        } finally {
            c.disconnect()
        }
    }

    suspend fun cachedCatalog(): Catalog? = withContext(Dispatchers.IO) {
        runCatching { parseCatalog(JSONObject(cache.readText())) }.getOrNull()?.takeIf { it.tours.isNotEmpty() }
    }

    suspend fun loadCatalog(): Catalog = coroutineScope {
        val parts = mapOf(
            "tours" to "tours?published=eq.true&order=sort_order&select=id,slug,title,category,duration,price_from,sale_price," +
                "per_person_pricing,image_url,tagline,description,highlights,itinerary,included,not_included",
            "options" to "tour_options?is_active=eq.true&order=sort_order&select=id,tour_id,duration_label,duration_minutes,price,sale_price",
            "points" to "meetup_points?active=eq.true&order=sort_order&select=id,name,address,map_url",
            "faqs" to "faqs?active=eq.true&order=sort_order&select=question,answer",
            "settings" to "site_settings?select=contact_phone,whatsapp_phone,contact_email,hotel_pickup_fee_cents," +
                "booking_cutoff_hours,group_discount_enabled,group_discount_tiers&limit=1",
        ).mapValues { (_, path) -> async(Dispatchers.IO) { table(path) } }
        val json = JSONObject().apply { parts.forEach { (name, rows) -> put(name, rows.await()) } }
        val catalog = parseCatalog(json)
        if (catalog.tours.isEmpty()) throw IOException("No tours")
        withContext(Dispatchers.IO) { cache.writeText(json.toString()) }
        catalog
    }

    // ---- Bookings, through the website ----

    private suspend fun site(body: JSONObject): JSONObject = withContext(Dispatchers.IO) {
        val c = open("${BuildConfig.SITE}/api/public/app", 40_000)
        try {
            c.requestMethod = "POST"
            c.doOutput = true
            c.setRequestProperty("Content-Type", "application/json")
            c.outputStream.use { it.write(body.toString().toByteArray()) }
            val json = runCatching { JSONObject(c.body()) }.getOrNull()
                ?: throw GuestError("Booking in the app isn't available right now.", siteUnavailable = true)
            if (!json.optBoolean("ok")) {
                throw GuestError(json.textOrNull("error") ?: "Something went wrong. Please try again.")
            }
            json.getJSONObject("data")
        } catch (e: IOException) {
            throw GuestError(OFFLINE)
        } finally {
            c.disconnect()
        }
    }

    /** Start time to places left. */
    suspend fun availability(date: String): List<Pair<String, Int>> =
        site(JSONObject().put("action", "availability").put("date", date))
            .optJSONArray("slots").objects().map { it.text("time") to it.optInt("left") }

    data class Promo(val code: String, val cents: Int)

    suspend fun promo(code: String, amountCents: Int, guests: Int): Promo {
        val r = site(JSONObject().put("action", "promo").put("code", code).put("amount_cents", amountCents).put("guests", guests))
        if (!r.optBoolean("valid")) throw GuestError(r.textOrNull("message") ?: "That code isn't valid.")
        return Promo(r.text("code"), r.optInt("discount_cents"))
    }

    suspend fun book(booking: JSONObject): JSONObject =
        site(JSONObject().put("action", "book").put("booking", booking))

    /** Asks the payment company, through the website, whether the money arrived. */
    suspend fun checkPayment(sessionId: String) {
        site(JSONObject().put("action", "status").put("session_id", sessionId))
    }

    suspend fun find(reference: String, email: String): Trip {
        val b = site(JSONObject().put("action", "find").put("reference", reference).put("email", email))
        return Trip(
            id = b.text("id"), sessionId = null, email = email, tourSlug = b.text("tour_slug"), title = b.text("tour_title"),
            date = b.textOrNull("travel_date"), time = b.textOrNull("travel_time")?.take(5), guests = b.optInt("guests"),
            totalCents = b.optInt("amount_cents"), pickup = b.text("pickup"), pickupAddress = b.text("pickup_address"),
            payment = b.text("payment_status"), status = b.text("status"), payUrl = null,
        )
    }

    // ---- Kept on this phone only ----

    var trips: List<Trip>
        get() = runCatching { JSONArray(prefs.getString("trips", "[]")).objects().map(Trip::from) }.getOrDefault(emptyList())
        set(v) = prefs.edit().putString("trips", JSONArray(v.map { it.toJson() }).toString()).apply()

    var saved: Set<String>
        get() = prefs.getStringSet("saved", emptySet())!!.toSet()
        set(v) = prefs.edit().putStringSet("saved", v).apply()

    fun contact(key: String) = prefs.getString("contact_$key", "").orEmpty()
    fun keepContact(name: String, email: String, phone: String) = prefs.edit()
        .putString("contact_name", name).putString("contact_email", email).putString("contact_phone", phone).apply()
}

fun mapSearch(place: String) = "https://www.google.com/maps/search/?api=1&query=" + URLEncoder.encode(place, "UTF-8")
