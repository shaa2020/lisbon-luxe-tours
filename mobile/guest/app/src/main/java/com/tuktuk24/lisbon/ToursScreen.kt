package com.tuktuk24.lisbon

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val filters = listOf<Pair<String, (Tour) -> Boolean>>(
    "All" to { true },
    "Lisbon" to { !outside(it) && it.perPerson },
    "Sintra and coast" to { outside(it) },
    "Airport" to { !it.perPerson },
)

private fun outside(t: Tour) = Regex("sintra|cascais|roca", RegexOption.IGNORE_CASE).containsMatchIn(t.slug)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ToursScreen(model: AppModel, open: (String) -> Unit) {
    var filter by rememberSaveable { mutableStateOf("All") }
    val catalog = model.catalog
    Column(Modifier.fillMaxSize()) {
        TopBar()
        PullToRefreshBox(model.loading && catalog != null, model::refresh, Modifier.fillMaxSize()) {
            if (catalog == null) {
                if (model.loading) CircularProgressIndicator(Modifier.align(Alignment.Center))
                else LazyColumn(Modifier.fillMaxSize()) {
                    item { Message("Tours couldn't load", "Please check your internet connection.", "Try again", model::refresh) }
                }
                return@PullToRefreshBox
            }
            val rows = catalog.tours.filter {
                if (filter == "Saved") it.slug in model.saved else filters.first { f -> f.first == filter }.second(it)
            }
            LazyVerticalGrid(
                GridCells.Adaptive(320.dp), Modifier.fillMaxSize(), contentPadding = PaddingValues(16.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp), horizontalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                item(span = { GridItemSpan(maxLineSpan) }) {
                    Column(Modifier.padding(top = 8.dp)) {
                        Text("See Lisbon by tuk tuk", style = MaterialTheme.typography.headlineMedium)
                        Text(
                            "Private tours. Pick a time and book in a minute.",
                            Modifier.padding(top = 4.dp, bottom = 12.dp), Muted,
                        )
                        @OptIn(ExperimentalLayoutApi::class)
                        androidx.compose.foundation.layout.FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            (filters.map { it.first } + "Saved").forEach { Chip(it, filter == it) { filter = it } }
                        }
                    }
                }
                if (rows.isEmpty()) item(span = { GridItemSpan(maxLineSpan) }) {
                    Message(
                        "Nothing here yet",
                        if (filter == "Saved") "Tap the heart on a tour to keep it here." else "Please choose another group.",
                        "See all tours",
                    ) { filter = "All" }
                }
                items(rows, { it.id }) { TourCard(it, it.slug in model.saved, { model.toggleSaved(it.slug) }) { open(it.slug) } }
            }
        }
    }
}

@Composable
fun Chip(text: String, selected: Boolean, enabled: Boolean = true, onClick: () -> Unit) = FilterChip(
    selected, onClick, { Text(text, Modifier.padding(vertical = 8.dp), fontWeight = FontWeight.SemiBold) }, enabled = enabled,
    colors = FilterChipDefaults.filterChipColors(
        containerColor = White, selectedContainerColor = Ink, selectedLabelColor = White, labelColor = Ink,
    ),
)

@Composable
private fun TourCard(t: Tour, saved: Boolean, onSave: () -> Unit, onClick: () -> Unit) = Card(
    onClick, Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(White), shape = MaterialTheme.shapes.large,
) {
    Box {
        Photo(t.image, Modifier.fillMaxWidth().aspectRatio(1.7f))
        Heart(saved, onSave, Modifier.align(Alignment.TopEnd).padding(10.dp))
    }
    Column(Modifier.padding(16.dp)) {
        Text(t.shortTitle, style = MaterialTheme.typography.titleMedium, minLines = 1, maxLines = 2, overflow = TextOverflow.Ellipsis)
        Row(Modifier.padding(top = 10.dp), verticalAlignment = Alignment.CenterVertically) {
            Duration(t, Modifier.weight(1f))
            Price(t)
        }
    }
}

@Composable
private fun Duration(t: Tour, modifier: Modifier = Modifier) = Row(modifier, verticalAlignment = Alignment.CenterVertically) {
    Icon(Icons.Outlined.Schedule, null, Modifier.size(18.dp), Muted)
    Text(
        if (t.options.size > 1) "${t.options.first().label} to ${t.options.last().label}" else t.options.firstOrNull()?.label ?: t.duration,
        Modifier.padding(start = 6.dp), Muted, fontSize = 14.sp,
    )
}

@Composable
private fun Price(t: Tour) = Row(verticalAlignment = Alignment.Bottom) {
    if (t.options.size > 1) Text("from ", color = Muted, fontSize = 13.sp, modifier = Modifier.padding(bottom = 2.dp))
    t.oldPrice?.let {
        Text(euros(it) + " ", Modifier.padding(bottom = 2.dp), Muted, fontSize = 14.sp, textDecoration = TextDecoration.LineThrough)
    }
    Text(euros(t.fromPrice), style = MaterialTheme.typography.titleLarge)
    Text(if (t.perPerson) " / person" else " / car", Modifier.padding(bottom = 2.dp), Muted, fontSize = 13.sp)
}

@Composable
private fun Heart(saved: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier) =
    IconButton(onClick, modifier.clip(CircleShape).background(White)) {
        Icon(
            if (saved) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
            if (saved) "Remove from saved" else "Save this tour", tint = if (saved) Red else Ink,
        )
    }

@Composable
fun TourScreen(model: AppModel, slug: String, back: () -> Unit, book: (String) -> Unit) {
    val t = model.tour(slug)
    val context = LocalContext.current
    Column(Modifier.fillMaxSize()) {
        TopBar(t?.shortTitle ?: "Tour", back)
        if (t == null) {
            if (model.loading) Box(Modifier.fillMaxSize(), Alignment.Center) { CircularProgressIndicator() }
            else Message("This tour isn't available", "It may have changed. Please choose another one.", "See all tours", back)
            return@Column
        }
        LazyColumn(Modifier.weight(1f)) {
            item {
                Centered {
                    Box {
                        Photo(t.image, Modifier.fillMaxWidth().aspectRatio(1.5f))
                        Heart(t.slug in model.saved, { model.toggleSaved(t.slug) }, Modifier.align(Alignment.TopEnd).padding(12.dp))
                    }
                }
            }
            item {
                Centered(Modifier.background(White)) {
                    Column(Modifier.padding(20.dp)) {
                        Text(t.shortTitle, style = MaterialTheme.typography.headlineMedium)
                        Duration(t, Modifier.padding(top = 10.dp, bottom = 14.dp))
                        Text(t.description.ifBlank { t.tagline }, lineHeight = 24.sp)
                        Spacer(Modifier.height(16.dp))
                        Text("Free cancellation up to 24 hours before the tour.", color = Green, fontWeight = FontWeight.SemiBold)
                    }
                }
            }
            if (t.highlights.isNotEmpty()) item {
                Section("What you'll see") { t.highlights.forEach { Bullet(it, true) } }
            }
            if (t.itinerary.isNotEmpty()) item {
                Section("Your route") {
                    t.itinerary.forEachIndexed { i, s ->
                        if (i > 0) HorizontalDivider(Modifier.padding(vertical = 12.dp), color = Line)
                        Row {
                            Text(stopTime(s.time), Modifier.width(64.dp), Red, fontWeight = FontWeight.Bold)
                            Column(Modifier.weight(1f)) {
                                Text(s.title, fontWeight = FontWeight.Bold)
                                if (s.detail.isNotBlank()) Text(s.detail, Modifier.padding(top = 2.dp), Muted)
                            }
                        }
                    }
                }
            }
            if (t.included.isNotEmpty() || t.notIncluded.isNotEmpty()) item {
                Section("Good to know") {
                    t.included.forEach { Bullet(it, true) }
                    t.notIncluded.forEach { Bullet("$it (not included)", false) }
                }
            }
            item {
                Centered(Modifier.padding(20.dp)) {
                    SideButton("Ask us on WhatsApp", modifier = Modifier.fillMaxWidth()) {
                        context.whatsapp(model.catalog!!.settings, "Hi! I have a question about the ${t.shortTitle}.")
                    }
                }
            }
        }
        BottomBar {
            Column(Modifier.weight(1f)) {
                Price(t)
                if (t.perPerson) Text("From 2 guests", color = Muted, fontSize = 13.sp)
            }
            MainButton("Check times") { book(t.slug) }
        }
    }
}

/** "01:05" on the route means 1 hour 5 minutes after the start. */
fun stopTime(time: String): String {
    val m = Regex("^(\\d{1,2}):(\\d{2})$").matchEntire(time.trim()) ?: return if (time.any(Char::isDigit)) time else "•"
    val h = m.groupValues[1].toInt()
    val min = m.groupValues[2].toInt()
    return when {
        h >= 9 -> time
        h == 0 && min == 0 -> "Start"
        h == 0 -> "$min min"
        min == 0 -> "$h h"
        else -> "${h}h %02d".format(min)
    }
}

@Composable
fun BottomBar(content: @Composable androidx.compose.foundation.layout.RowScope.() -> Unit) = Column(Modifier.background(White)) {
    HorizontalDivider(color = Line)
    Centered(Modifier.navigationBarsPadding()) {
        Row(Modifier.padding(horizontal = 20.dp, vertical = 12.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically, content = content)
    }
}

@Composable
fun Section(title: String, content: @Composable () -> Unit) = Centered(Modifier.padding(top = 10.dp).background(White)) {
    Column(Modifier.padding(20.dp)) {
        Heading(title, Modifier.padding(bottom = 14.dp))
        content()
    }
}

@Composable
private fun Bullet(text: String, yes: Boolean) = Row(Modifier.padding(vertical = 5.dp)) {
    Icon(if (yes) Icons.Filled.Check else Icons.Filled.Close, null, Modifier.padding(top = 2.dp).size(18.dp), if (yes) Green else Muted)
    Text(text, Modifier.padding(start = 10.dp), if (yes) Ink else Muted)
}
