package com.tuktuk24.lisbon

import android.content.Context
import android.content.Intent
import androidx.activity.compose.LocalActivity
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.outlined.CloudOff
import androidx.compose.material.icons.outlined.Explore
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material.icons.outlined.Share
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
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import kotlin.math.min
import kotlinx.coroutines.launch

private val filters = listOf<Pair<String, (Tour) -> Boolean>>(
    "All" to { true },
    "Lisbon" to { !outside(it) && it.perPerson },
    "Day trips" to { outside(it) },
    "Airport" to { !it.perPerson },
)

private fun outside(t: Tour) = Regex("sintra|cascais|roca", RegexOption.IGNORE_CASE).containsMatchIn(t.slug)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ToursScreen(model: AppModel, open: (String) -> Unit) {
    var filter by rememberSaveable { mutableStateOf("All") }
    val catalog = model.catalog
    val scroll = TopAppBarDefaults.enterAlwaysScrollBehavior()
    Column(Modifier.fillMaxSize().nestedScroll(scroll.nestedScrollConnection)) {
        TopBar(scroll = scroll)
        PullToRefreshBox(model.loading && catalog != null, model::refresh, Modifier.fillMaxSize()) {
            if (catalog == null && !model.loading) {
                LazyColumn(Modifier.fillMaxSize()) {
                    item { Message(Icons.Outlined.CloudOff, "Tours couldn't load", "Please check your internet connection.", "Try again", model::refresh) }
                }
                return@PullToRefreshBox
            }
            val rows = catalog?.tours?.filter {
                if (filter == "Saved") it.slug in model.saved else filters.first { f -> f.first == filter }.second(it)
            }
            LazyVerticalGrid(
                GridCells.Adaptive(300.dp), Modifier.fillMaxSize(), contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 24.dp),
                verticalArrangement = Arrangement.spacedBy(16.dp), horizontalArrangement = Arrangement.spacedBy(16.dp),
            ) {
                item("top", { GridItemSpan(maxLineSpan) }) {
                    Column(Modifier.padding(top = 4.dp)) {
                        Text("See Lisbon by tuk tuk", style = MaterialTheme.typography.headlineMedium)
                        Text("Private tours. Pick a time and book in a minute.", Modifier.padding(top = 2.dp), Muted)
                    }
                }
                // Swipes sideways to the edge of the screen, like other Android filters.
                item("filters", { GridItemSpan(maxLineSpan) }) {
                    LazyRow(
                        Modifier.layout { m, c ->
                            val edge = 16.dp.roundToPx()
                            val row = m.measure(c.copy(minWidth = c.maxWidth + 2 * edge, maxWidth = c.maxWidth + 2 * edge))
                            layout(c.maxWidth, row.height) { row.place(-edge, 0) }
                        },
                        contentPadding = PaddingValues(horizontal = 16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) { items(filters.map { it.first } + "Saved") { Chip(it, filter == it) { filter = it } } }
                }
                if (rows == null) items(4) { LoadingCard() }
                else if (rows.isEmpty()) item("empty", { GridItemSpan(maxLineSpan) }) {
                    Message(
                        Icons.Outlined.FavoriteBorder, "Nothing here yet",
                        if (filter == "Saved") "Tap the heart on a tour to keep it here." else "Please choose another group.",
                        "See all tours",
                    ) { filter = "All" }
                }
                else items(rows, { it.id }) {
                    TourCard(it, it.slug in model.saved, { model.toggleSaved(it.slug) }, Modifier.animateItem()) { open(it.slug) }
                }
            }
        }
    }
}

@Composable
fun Chip(text: String, selected: Boolean, enabled: Boolean = true, onClick: () -> Unit) {
    val haptic = LocalHapticFeedback.current
    FilterChip(
        selected, { haptic.performHapticFeedback(HapticFeedbackType.SegmentTick); onClick() },
        { Text(text, Modifier.padding(vertical = 10.dp), fontWeight = FontWeight.SemiBold) }, enabled = enabled,
        colors = FilterChipDefaults.filterChipColors(
            containerColor = Sheet, labelColor = Ink,
            selectedContainerColor = MaterialTheme.colorScheme.secondary, selectedLabelColor = MaterialTheme.colorScheme.onSecondary,
        ),
    )
}

@Composable
private fun LoadingCard() = Card(Modifier.fillMaxWidth(), MaterialTheme.shapes.large, CardDefaults.cardColors(Sheet)) {
    Placeholder(Modifier.fillMaxWidth().aspectRatio(1.7f))
    Placeholder(Modifier.padding(start = 16.dp, top = 18.dp).fillMaxWidth(0.7f).height(18.dp))
    Placeholder(Modifier.padding(start = 16.dp, top = 12.dp, bottom = 20.dp).fillMaxWidth(0.4f).height(14.dp))
}

@Composable
private fun TourCard(t: Tour, saved: Boolean, onSave: () -> Unit, modifier: Modifier, onClick: () -> Unit) = Card(
    onClick, modifier.fillMaxWidth(), colors = CardDefaults.cardColors(Sheet), shape = MaterialTheme.shapes.large,
) {
    Box {
        Photo(t.image, Modifier.moves("photo-${t.slug}").fillMaxWidth().aspectRatio(1.7f))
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
        t.length, Modifier.padding(start = 6.dp), Muted, fontSize = 14.sp,
    )
}

@Composable
private fun Price(t: Tour) = Row(verticalAlignment = Alignment.Bottom) {
    if (t.options.size > 1) Text("from ", color = Muted, fontSize = 13.sp, modifier = Modifier.padding(bottom = 2.dp))
    t.oldPrice?.let {
        Text(euros(it), Modifier.padding(bottom = 2.dp, end = 6.dp), Muted, fontSize = 14.sp, textDecoration = TextDecoration.LineThrough)
    }
    Text(euros(t.fromPrice), style = MaterialTheme.typography.titleLarge)
    Text(if (t.perPerson) " / person" else " / car", Modifier.padding(bottom = 2.dp), Muted, fontSize = 13.sp)
}

@Composable
private fun Heart(saved: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier) {
    val haptic = LocalHapticFeedback.current
    val beat = remember { Animatable(1f) }
    val scope = rememberCoroutineScope()
    RoundIcon(
        if (saved) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder, if (saved) "Remove from saved" else "Save this tour",
        modifier, if (saved) Accent else Ink, beat.value,
    ) {
        haptic.performHapticFeedback(if (saved) HapticFeedbackType.ToggleOff else HapticFeedbackType.ToggleOn)
        scope.launch {
            beat.snapTo(0.7f)
            beat.animateTo(1f, spring(Spring.DampingRatioMediumBouncy, Spring.StiffnessMedium))
        }
        onClick()
    }
}

/** An icon that stays readable on top of a photo. */
@Composable
private fun RoundIcon(icon: ImageVector, label: String, modifier: Modifier = Modifier, tint: Color = Ink, scale: Float = 1f, onClick: () -> Unit) =
    IconButton(onClick, modifier.clip(CircleShape).background(Sheet)) {
        Icon(icon, label, Modifier.graphicsLayer { scaleX = scale; scaleY = scale }, tint)
    }

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TourScreen(model: AppModel, slug: String, back: () -> Unit, book: (String) -> Unit) {
    val t = model.tour(slug)
    val context = LocalContext.current
    if (t == null) {
        Column(Modifier.fillMaxSize()) {
            TopBar("Tour", back)
            if (model.loading) Box(Modifier.fillMaxSize(), Alignment.Center) { CircularProgressIndicator() }
            else Message(Icons.Outlined.Explore, "This tour isn't available", "It may have changed. Please choose another one.", "See all tours", back)
        }
        return
    }
    val list = rememberLazyListState()
    val height = min(LocalConfiguration.current.screenWidthDp * 0.86f, 440f).dp
    val barPx = with(LocalDensity.current) { (height - 110.dp).toPx() }
    // 0 while the photo is in view, 1 once the page has scrolled past it.
    val past by remember(barPx) {
        derivedStateOf { if (list.firstVisibleItemIndex > 0) 1f else (list.firstVisibleItemScrollOffset / barPx * 3 - 2).coerceIn(0f, 1f) }
    }
    ClockColour(onPhoto = past < 0.5f)

    Column(Modifier.fillMaxSize()) {
        Box(Modifier.weight(1f)) {
        LazyColumn(Modifier.fillMaxSize(), list, contentPadding = PaddingValues(bottom = 16.dp)) {
            item {
                Box(Modifier.fillMaxWidth().height(height).clipToBounds()) {
                    Photo(
                        t.image,
                        Modifier.graphicsLayer { translationY = if (list.firstVisibleItemIndex == 0) list.firstVisibleItemScrollOffset * 0.4f else 0f }
                            .moves("photo-${t.slug}").fillMaxSize(),
                    )
                    // Keeps the clock and battery readable on bright photos.
                    Box(Modifier.fillMaxWidth().height(110.dp).background(Brush.verticalGradient(listOf(Color(0x99000000), Color.Transparent))))
                }
            }
            item {
                Centered(Modifier.padding(start = 20.dp, end = 20.dp, top = 20.dp, bottom = 8.dp)) {
                    Column {
                        Text(t.shortTitle, style = MaterialTheme.typography.headlineMedium)
                        Duration(t, Modifier.padding(top = 8.dp, bottom = 14.dp))
                        Text(t.description.ifBlank { t.tagline }, lineHeight = 24.sp)
                        Row(Modifier.padding(top = 16.dp), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Filled.Check, null, Modifier.size(20.dp), Green)
                            Text("Free cancellation up to 24 hours before the tour.", Modifier.padding(start = 8.dp), Green, fontWeight = FontWeight.SemiBold)
                        }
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
                            Text(stopTime(s.time), Modifier.width(64.dp), Accent, fontWeight = FontWeight.Bold)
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
            Box(Modifier.graphicsLayer { alpha = past }) { TourTitleBar(t.shortTitle) }
            Row(Modifier.statusBarsPadding().fillMaxWidth().height(64.dp).padding(horizontal = 8.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
                RoundIcon(Icons.AutoMirrored.Filled.ArrowBack, "Back", onClick = back)
                Spacer(Modifier.weight(1f))
                RoundIcon(Icons.Outlined.Share, "Share this tour") { context.share(t) }
                Heart(t.slug in model.saved, { model.toggleSaved(t.slug) })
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

@Composable
private fun TourTitleBar(title: String) = Box(Modifier.fillMaxWidth().background(Sheet).statusBarsPadding().height(64.dp), Alignment.CenterStart) {
    Text(title, Modifier.padding(start = 68.dp, end = 120.dp), style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
}

/** White clock and battery on the photo; the phone's normal colours everywhere else. */
@Composable
private fun ClockColour(onPhoto: Boolean) {
    val view = LocalView.current
    val window = LocalActivity.current?.window ?: return
    val dark = isSystemInDarkTheme()
    DisposableEffect(onPhoto, dark) {
        val bars = WindowCompat.getInsetsController(window, view)
        bars.isAppearanceLightStatusBars = !onPhoto && !dark
        onDispose { bars.isAppearanceLightStatusBars = !dark }
    }
}

private fun Context.share(t: Tour) = startActivity(
    Intent.createChooser(
        Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "${t.shortTitle} with TukTuk24 in Lisbon: ${BuildConfig.SITE}/tours/${t.slug}"),
        null,
    ),
)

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
fun BottomBar(content: @Composable RowScope.() -> Unit) = Surface(color = MaterialTheme.colorScheme.surfaceContainer, shadowElevation = 8.dp) {
    Centered(Modifier.navigationBarsPadding()) {
        Row(Modifier.padding(horizontal = 20.dp, vertical = 12.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically, content = content)
    }
}

@Composable
private fun Bullet(text: String, yes: Boolean) = Row(Modifier.padding(vertical = 5.dp)) {
    Icon(if (yes) Icons.Filled.Check else Icons.Filled.Close, null, Modifier.padding(top = 2.dp).size(18.dp), if (yes) Green else Muted)
    Text(text, Modifier.padding(start = 10.dp), if (yes) Ink else Muted)
}
