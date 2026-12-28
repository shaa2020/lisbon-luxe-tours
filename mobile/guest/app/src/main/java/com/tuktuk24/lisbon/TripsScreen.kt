package com.tuktuk24.lisbon

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.provider.CalendarContract
import android.widget.Toast
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.Map
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import java.time.LocalDate
import java.time.LocalTime

private fun state(t: Trip) = when {
    t.cancelled -> "Cancelled" to Muted
    t.payment == "paid" -> "Paid" to Green
    t.payment == "deposit_paid" -> "Deposit paid" to Green
    t.payment == "refunded" -> "Refunded" to Muted
    t.payment == "request" -> "We'll confirm soon" to Ink
    else -> "Not paid yet" to DeepRed
}

@Composable
fun TripsScreen(model: AppModel, onBrowse: () -> Unit) {
    var removing by remember { mutableStateOf<Trip?>(null) }
    Column(Modifier.fillMaxSize().imePadding()) {
        TopBar("My trips")
        if (model.checking) LinearProgressIndicator(Modifier.fillMaxWidth())
        LazyColumn(Modifier.fillMaxSize()) {
            if (model.trips.isEmpty()) item {
                Message("No trips yet", "Tours you book in this app appear here.", "See tours", onBrowse)
            }
            items(model.trips, { it.id }) { TripCard(it, model) { removing = it } }
            item { FindTrip(model) }
        }
    }
    removing?.let { t ->
        AlertDialog(
            { removing = null },
            confirmButton = { TextButton({ model.removeTrip(t.id); removing = null }) { Text("Remove") } },
            dismissButton = { TextButton({ removing = null }) { Text("Keep") } },
            title = { Text("Remove from this phone?") },
            text = { Text("This doesn't cancel your booking. To cancel, message us on WhatsApp.") },
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun TripCard(t: Trip, model: AppModel, onRemove: () -> Unit) {
    val context = LocalContext.current
    val catalog = model.catalog
    val settings = catalog?.settings ?: Settings()
    val (label, color) = state(t)
    Centered(Modifier.padding(start = 16.dp, end = 16.dp, top = 16.dp)) {
        Card(Modifier.fillMaxWidth(), shape = MaterialTheme.shapes.large, colors = CardDefaults.cardColors(White)) {
            Column(Modifier.padding(18.dp)) {
                Text(label, color = color, fontWeight = FontWeight.Bold)
                Text(t.title.substringBefore(" – "), Modifier.padding(top = 4.dp, bottom = 8.dp), style = MaterialTheme.typography.titleLarge)
                Text(showDate(t.date) + (t.time?.let { " at ${showTime(it)}" } ?: ""), fontWeight = FontWeight.SemiBold)
                Text("${t.guests} ${if (t.guests == 1) "guest" else "guests"} · ${euros(t.totalCents)}", color = Muted)
                if (t.pickup.isNotBlank()) Text("Meet at: ${tidy(t.pickup)}", Modifier.padding(top = 8.dp))
                if (t.pickupAddress.isNotBlank() && t.pickupAddress != t.pickup) Text(t.pickupAddress, color = Muted)
                Text("Reference: ${t.reference}", Modifier.padding(top = 8.dp), Muted)
                if (!t.paid && !t.cancelled && t.payment != "request" && t.payUrl != null) {
                    MainButton("Finish payment", Modifier.fillMaxWidth().padding(top = 14.dp)) { context.openPage(t.payUrl) }
                }
                FlowRow(Modifier.padding(top = 14.dp), Arrangement.spacedBy(8.dp), Arrangement.spacedBy(4.dp)) {
                    if (t.pickup.isNotBlank()) SideButton("Map", Icons.Outlined.Map) {
                        val point = catalog?.points?.firstOrNull { it.name == t.pickup }?.mapUrl
                        context.openUrl(point?.ifBlank { null } ?: mapSearch(t.pickupAddress.ifBlank { t.pickup }))
                    }
                    if (t.date != null && !t.cancelled) SideButton("Calendar", Icons.Outlined.CalendarMonth) { context.addToCalendar(t) }
                    SideButton("WhatsApp", Icons.Outlined.ChatBubbleOutline) {
                        context.whatsapp(settings, "Hi TukTuk24! My booking reference is ${t.reference}. ")
                    }
                }
                TextButton(onRemove, Modifier.padding(top = 4.dp)) { Text("Remove from this phone", color = Muted) }
            }
        }
    }
}

private fun Context.addToCalendar(t: Trip) {
    val start = LocalDate.parse(t.date).atTime(t.time?.let(LocalTime::parse) ?: LocalTime.of(9, 0)).atZone(LISBON)
    try {
        startActivity(
            Intent(Intent.ACTION_INSERT, CalendarContract.Events.CONTENT_URI)
                .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, start.toInstant().toEpochMilli())
                .putExtra(CalendarContract.EXTRA_EVENT_ALL_DAY, t.time == null)
                .putExtra(CalendarContract.Events.TITLE, "TukTuk24: ${t.title.substringBefore(" – ")}")
                .putExtra(CalendarContract.Events.EVENT_LOCATION, t.pickupAddress.ifBlank { t.pickup })
                .putExtra(CalendarContract.Events.DESCRIPTION, "Booking reference ${t.reference}"),
        )
    } catch (_: ActivityNotFoundException) {
        Toast.makeText(this, "No calendar app found on this phone.", Toast.LENGTH_LONG).show()
    }
}

@Composable
private fun FindTrip(model: AppModel) {
    var reference by rememberSaveable { mutableStateOf("") }
    var email by rememberSaveable { mutableStateOf("") }
    var note by remember { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    Section("Booked on our website?") {
        Text("Add your booking here with its reference and your email.", color = Muted)
        Field(reference, { reference = it }, "Booking reference", KeyboardType.Text, KeyboardCapitalization.Characters)
        Field(email, { email = it }, "Email", KeyboardType.Email)
        note?.let { Text(it, Modifier.padding(top = 8.dp), DeepRed) }
        MainButton("Add my booking", Modifier.fillMaxWidth().padding(top = 14.dp), busy, reference.length >= 6 && email.isNotBlank()) {
            busy = true
            scope.launch {
                note = try {
                    model.keepTrip(model.data.find(reference.trim(), email.trim()))
                    reference = ""
                    null
                } catch (e: GuestError) {
                    e.message
                }
                busy = false
            }
        }
    }
}
