package com.tuktuk24.lisbon

import android.app.Application
import android.util.Log
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import org.json.JSONObject

class AppModel(app: Application) : AndroidViewModel(app) {
    val data = Data(app)

    var catalog by mutableStateOf<Catalog?>(null)
        private set
    var loading by mutableStateOf(true)
        private set
    var failed by mutableStateOf(false)
        private set
    var trips by mutableStateOf(data.trips)
        private set
    var saved by mutableStateOf(data.saved)
        private set
    var checking by mutableStateOf(false)
        private set

    var booking by mutableStateOf(false)
        private set
    var bookingError by mutableStateOf<String?>(null)
    /** Set once a booking is made, until the screen has moved on to payment. */
    var booked by mutableStateOf<Trip?>(null)

    init {
        refresh()
    }

    fun refresh() {
        viewModelScope.launch {
            loading = true
            failed = false
            if (catalog == null) catalog = data.cachedCatalog()
            try {
                catalog = data.loadCatalog()
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.w("TukTuk24", "Tours not loaded", e)
                failed = true
            }
            loading = false
        }
    }

    fun tour(slug: String) = catalog?.tours?.firstOrNull { it.slug == slug }

    fun toggleSaved(slug: String) {
        saved = if (slug in saved) saved - slug else saved + slug
        data.saved = saved
    }

    /** Runs here, not on the screen, so turning the phone never loses a booking. */
    fun book(details: JSONObject, trip: Trip) {
        if (booking) return
        booking = true
        bookingError = null
        viewModelScope.launch {
            try {
                val res = data.book(details)
                val url = res.textOrNull("url")
                val made = trip.copy(
                    id = res.text("booking_id"), sessionId = res.textOrNull("session_id"), payUrl = url,
                    payment = if (url == null) "request" else "pending",
                )
                data.keepContact(details.text("customer_name"), trip.email, details.text("phone"))
                keepTrip(made)
                booked = made
            } catch (e: GuestError) {
                bookingError = e.message
            } finally {
                booking = false
            }
        }
    }

    fun keepTrip(trip: Trip) {
        trips = listOf(trip) + trips.filter { it.id != trip.id }
        data.trips = trips
    }

    fun removeTrip(id: String) {
        trips = trips.filter { it.id != id }
        data.trips = trips
    }

    /** Runs each time the guest comes back to the app, for example after paying. */
    fun refreshTrips() {
        if (checking || trips.isEmpty()) return
        viewModelScope.launch {
            checking = true
            for (t in trips.take(10)) {
                try {
                    if (!t.paid && t.sessionId != null) data.checkPayment(t.sessionId)
                    val now = data.find(t.id, t.email)
                    trips = trips.map { if (it.id == t.id) now.copy(sessionId = t.sessionId, payUrl = t.payUrl) else it }
                } catch (e: CancellationException) {
                    throw e
                } catch (_: Exception) {
                    // Keep what the phone already knows.
                }
            }
            data.trips = trips
            checking = false
        }
    }
}
