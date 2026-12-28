package com.tuktuk24.lisbon

import android.app.Application
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch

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
            } catch (_: Exception) {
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
