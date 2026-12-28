package com.tuktuk24.lisbon

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Remove
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.Explore
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.DatePicker
import androidx.compose.material3.DatePickerDialog
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalIconButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.RadioButton
import androidx.compose.material3.RadioButtonDefaults
import androidx.compose.material3.SelectableDates
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberDatePickerState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.draw.clip
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.contentType
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.util.UUID
import kotlin.math.max
import kotlinx.coroutines.launch
import org.json.JSONObject

private val longDate = DateTimeFormatter.ofPattern("EEEE, MMMM d, yyyy", Locale.US)
private val emailRule = Regex("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")

fun showDate(iso: String?): String = runCatching { LocalDate.parse(iso).format(longDate) }.getOrDefault("Date to confirm")

/** 17:00 is shown as 5:00 PM, the way most of our guests read time. */
fun showTime(time: String): String = runCatching {
    java.time.LocalTime.parse(time).format(DateTimeFormatter.ofPattern("h:mm a", Locale.US))
}.getOrDefault(time)

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun BookScreen(model: AppModel, slug: String, back: () -> Unit, done: () -> Unit) {
    val catalog = model.catalog
    val tour = model.tour(slug)
    Column(Modifier.fillMaxSize().imePadding()) {
        if (catalog == null || tour == null) {
            TopBar("Book your tour", back)
            Message(Icons.Outlined.Explore, "This tour isn't available", "It may have changed. Please choose another one.", "Go back", back)
            return@Column
        }
        val s = catalog.settings
        val context = LocalContext.current
        val scope = rememberCoroutineScope()
        val haptic = LocalHapticFeedback.current
        var step by rememberSaveable { mutableIntStateOf(0) }

        var optionId by rememberSaveable { mutableStateOf(tour.options.firstOrNull()?.id) }
        var date by rememberSaveable { mutableStateOf<String?>(null) }
        var time by rememberSaveable { mutableStateOf<String?>(null) }
        var guests by rememberSaveable { mutableIntStateOf(tour.minGuests) }
        // A meeting point's id, or "hotel".
        var pickup by rememberSaveable { mutableStateOf<String?>(null) }
        var hotel by rememberSaveable { mutableStateOf("") }
        var name by rememberSaveable { mutableStateOf(model.data.contact("name")) }
        var email by rememberSaveable { mutableStateOf(model.data.contact("email")) }
        var phone by rememberSaveable { mutableStateOf(model.data.contact("phone")) }
        var deposit by rememberSaveable { mutableStateOf(false) }
        var code by rememberSaveable { mutableStateOf("") }
        var promo by remember { mutableStateOf<Data.Promo?>(null) }
        var promoNote by remember { mutableStateOf<String?>(null) }
        var picking by remember { mutableStateOf(false) }
        var slots by remember { mutableStateOf<List<Pair<String, Int>>?>(null) }
        var slotsError by remember { mutableStateOf<GuestError?>(null) }
        var retry by remember { mutableIntStateOf(0) }
        val visit = rememberSaveable { UUID.randomUUID().toString().take(12) }

        val option = tour.options.firstOrNull { it.id == optionId }
        val q = quote(option?.current ?: tour.salePrice ?: tour.price, guests, tour.perPerson, pickup == "hotel", s)
        val total = max(100, q.totalCents - (promo?.cents ?: 0))
        val payNow = if (deposit) (total * 20 + 50) / 100 else total

        // A code is worth a different amount once the price changes.
        LaunchedEffect(q.totalCents, guests) { promo = null; promoNote = null }

        LaunchedEffect(date, retry) {
            slots = null
            slotsError = null
            val day = date ?: return@LaunchedEffect
            try {
                slots = model.data.availability(day)
                if (slots?.any { it.first == time && it.second > 0 } != true) time = null
            } catch (e: GuestError) {
                slotsError = e
            }
        }

        /** What is still missing on this step, in the guest's words. */
        fun missing(): String? = when (step) {
            0 -> when {
                date == null -> "Please choose a date."
                time == null -> "Please choose a start time."
                else -> null
            }
            1 -> when {
                pickup == null -> "Please choose where we should meet you."
                pickup == "hotel" && hotel.trim().length < 4 -> "Please enter your hotel or address."
                else -> null
            }
            2 -> when {
                name.isBlank() -> "Please enter your name."
                !emailRule.matches(email.trim()) -> "Please check your email address."
                phone.count(Char::isDigit) < 8 -> "Please enter your WhatsApp number with the country code."
                else -> null
            }
            else -> null
        }

        fun pay() {
            val point = catalog.points.firstOrNull { it.id == pickup }
            val details = listOf(slug, optionId, date, time, guests, name, email, phone, deposit, promo?.code, pickup, hotel).joinToString("|")
            val request = JSONObject().apply {
                put("tour_slug", slug); put("tour_title", tour.title)
                put("customer_name", name.trim()); put("email", email.trim()); put("phone", phone.trim())
                put("travel_date", date); put("time", time); put("guests", guests)
                put("amount", q.totalCents); put("deposit_pct", if (deposit) 20 else 100)
                put("tour_option_id", optionId ?: JSONObject.NULL)
                put("discount_code", promo?.code ?: JSONObject.NULL)
                put("pickup", point == null); put("pickup_type", if (point == null) "hotel" else "meetup")
                put("meetup_point_id", point?.id ?: JSONObject.NULL)
                put("pickup_address", if (point == null) hotel.trim() else JSONObject.NULL)
                put("notes", "Booked in the Android app")
                // Same details give the same key, so a second tap never books twice.
                put("idempotency_key", "app_${visit}_${Integer.toHexString(details.hashCode())}")
            }
            model.book(
                request,
                Trip(
                    id = "", sessionId = null, email = email.trim(), tourSlug = slug, title = tour.title, date = date, time = time,
                    guests = guests, totalCents = total, pickup = point?.name ?: hotel.trim(),
                    pickupAddress = point?.address ?: hotel.trim(), payment = "pending", status = "new", payUrl = null,
                ),
            )
        }

        LaunchedEffect(model.booked) {
            val trip = model.booked ?: return@LaunchedEffect
            model.booked = null
            done()
            trip.payUrl?.let(context::openPage)
        }
        LaunchedEffect(date, time, pickup, hotel, name, email, phone, step) { model.bookingError = null }

        fun next() {
            model.bookingError = missing()
            when {
                model.bookingError != null -> haptic.performHapticFeedback(HapticFeedbackType.Reject)
                step < steps.lastIndex -> { haptic.performHapticFeedback(HapticFeedbackType.ContextClick); step++ }
                else -> { haptic.performHapticFeedback(HapticFeedbackType.Confirm); pay() }
            }
        }
        fun previous() { if (step > 0) step-- else back() }
        BackHandler(step > 0) { previous() }

        TopBar(steps[step], ::previous) {
            Text("${step + 1} of ${steps.size}", Modifier.padding(end = 20.dp), Muted, fontWeight = FontWeight.SemiBold)
        }
        val progress by animateFloatAsState((step + 1f) / steps.size, label = "progress")
        LinearProgressIndicator({ progress }, Modifier.fillMaxWidth(), Accent, MaterialTheme.colorScheme.surfaceContainerHighest, drawStopIndicator = {})

        AnimatedContent(
            step, Modifier.weight(1f),
            {
                val way = if (targetState > initialState) 1 else -1
                (slideInHorizontally { way * it / 4 } + fadeIn()) togetherWith (slideOutHorizontally { -way * it / 4 } + fadeOut(tween(120)))
            },
            label = "step",
        ) { shown ->
            Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(bottom = 16.dp)) {
                when (shown) {
                    0 -> {
                        Section(tour.shortTitle) {
                            if (tour.options.size > 1) {
                                Text("Duration", Modifier.padding(bottom = 8.dp), fontWeight = FontWeight.Bold)
                                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    tour.options.forEach { o -> Chip("${o.label} · ${euros(o.current)}", o.id == optionId) { optionId = o.id } }
                                }
                            }
                            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                Text(if (tour.perPerson) "Guests" else "Passengers", Modifier.weight(1f), fontWeight = FontWeight.Bold)
                                Stepper(guests, tour.minGuests) { guests = it }
                            }
                        }
                        Section("Which day?") {
                            Days(date) { date = it }
                            Row(Modifier.fillMaxWidth().padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                                Text(date?.let { LocalDate.parse(it).format(shortDate) } ?: "Swipe to see more days", Modifier.weight(1f), if (date == null) Muted else Ink, fontWeight = FontWeight.SemiBold)
                                TextButton({ picking = true }) {
                                    Icon(Icons.Outlined.CalendarMonth, null, Modifier.padding(end = 6.dp).size(18.dp), Accent)
                                    Text("Calendar", color = Accent)
                                }
                            }
                        }
                        AnimatedVisibility(date != null) {
                            Section("Start time in Lisbon") {
                                val problem = slotsError
                                val open = slots
                                when {
                                    problem != null -> Column {
                                        Text(problem.message.orEmpty(), color = Alert)
                                        Row(Modifier.padding(top = 8.dp), Arrangement.spacedBy(8.dp)) {
                                            SideButton("Try again") { retry++ }
                                            if (problem.siteUnavailable) SideButton("Book on our website") { context.openPage("${BuildConfig.SITE}/tours/$slug") }
                                        }
                                    }
                                    open == null -> FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                                        repeat(6) { Placeholder(Modifier.size(92.dp, 40.dp)) }
                                    }
                                    else -> {
                                        val free = open.filter { (t, left) -> left > 0 && !isTooSoon(LocalDate.parse(date ?: return@Section), t, s.cutoffHours) }
                                        if (free.isEmpty()) Text("No times left on this day. Please choose another date, or ask us on WhatsApp.", color = Alert)
                                        else FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                            open.forEach { (t, _) -> Chip(showTime(t), t == time, free.any { it.first == t }) { time = t } }
                                        }
                                    }
                                }
                            }
                        }
                    }
                    1 -> Section(null) {
                        catalog.points.forEach { p -> Choice(pickup == p.id, tidy(p.name), p.address, "Free") { pickup = p.id } }
                        Choice(pickup == "hotel", "Pick me up at my hotel", "Pickup and drop-off in Lisbon", "+" + euros(s.pickupFeeCents)) { pickup = "hotel" }
                        AnimatedVisibility(pickup == "hotel") {
                            Field(hotel, { hotel = it }, "Hotel name or address", KeyboardType.Text, KeyboardCapitalization.Words, last = true)
                        }
                    }
                    2 -> Section(null) {
                        Text("We use WhatsApp to tell you about your pickup.", color = Muted)
                        Field(name, { name = it }, "Full name", KeyboardType.Text, KeyboardCapitalization.Words, fill = ContentType.PersonFullName)
                        Field(email, { email = it }, "Email", KeyboardType.Email, fill = ContentType.EmailAddress)
                        Field(phone, { phone = it }, "WhatsApp number", KeyboardType.Phone, fill = ContentType.PhoneNumber, hint = "With country code, such as +1 555 010 0000", last = true)
                    }
                    else -> {
                        Section(tour.shortTitle) {
                            Text(showDate(date) + (time?.let { " at ${showTime(it)}" } ?: ""), fontWeight = FontWeight.SemiBold)
                            Text(tidy(catalog.points.firstOrNull { it.id == pickup }?.name ?: hotel.trim()), Modifier.padding(top = 4.dp), Muted)
                            HorizontalDivider(Modifier.padding(vertical = 14.dp), color = Line)
                            Sum(if (tour.perPerson) "$guests guests" else "Transfer", euros(q.guestsCents))
                            if (q.groupDiscountCents > 0) Sum("Group discount", "−" + euros(q.groupDiscountCents))
                            if (q.pickupCents > 0) Sum("Hotel pickup", euros(q.pickupCents))
                            promo?.let { Sum("Code ${it.code}", "−" + euros(it.cents)) }
                            Sum("Total", euros(total), true)
                            if (deposit) Sum("Left to pay on the day", euros(total - payNow))
                        }
                        Section("How much now?") {
                            Choice(!deposit, "Pay everything now", null, euros(total)) { deposit = false }
                            Choice(deposit, "Pay 20% now", "Pay the rest on the day of the tour", euros((total * 20 + 50) / 100)) { deposit = true }
                        }
                        Section("Promo code") {
                            Row(Modifier.fillMaxWidth(), Arrangement.spacedBy(10.dp), Alignment.CenterVertically) {
                                Field(code, { code = it; promo = null; promoNote = null }, "Code", KeyboardType.Text, KeyboardCapitalization.Characters, Modifier.weight(1f), last = true)
                                SideButton("Apply", modifier = Modifier.padding(top = 8.dp)) {
                                    if (code.isNotBlank()) scope.launch {
                                        try {
                                            promo = model.data.promo(code.trim().uppercase(), q.totalCents, guests)
                                            promoNote = null
                                            haptic.performHapticFeedback(HapticFeedbackType.Confirm)
                                        } catch (e: GuestError) {
                                            promoNote = e.message
                                            haptic.performHapticFeedback(HapticFeedbackType.Reject)
                                        }
                                    }
                                }
                            }
                            promoNote?.let { Text(it, Modifier.padding(top = 6.dp), Alert) }
                        }
                        Centered(Modifier.padding(horizontal = 32.dp, vertical = 14.dp)) {
                            Column {
                                Text(
                                    "You pay on a secure payment page. Free cancellation up to 24 hours before the tour; later cancellations are not refunded.",
                                    color = Muted, fontSize = 14.sp,
                                )
                                TextButton({ context.openPage(BuildConfig.SITE + "/terms") }, contentPadding = PaddingValues(0.dp)) { Text("Read the terms", color = Accent) }
                            }
                        }
                    }
                }
            }
        }
        BottomBar {
            val lastStep = step == steps.lastIndex
            Column(Modifier.weight(1f)) {
                AnimatedVisibility(model.bookingError != null) {
                    Text(
                        model.bookingError.orEmpty(), Modifier.padding(bottom = 10.dp).semantics { liveRegion = LiveRegionMode.Assertive },
                        Alert, fontWeight = FontWeight.SemiBold,
                    )
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (!lastStep) Column(Modifier.weight(1f)) {
                        Text("Total", color = Muted, fontSize = 13.sp)
                        Rolling(euros(total), MaterialTheme.typography.titleLarge)
                    }
                    MainButton(if (lastStep) "Pay ${euros(payNow)}" else "Next", if (lastStep) Modifier.fillMaxWidth() else Modifier.widthIn(min = 132.dp), model.booking, onClick = ::next)
                }
            }
        }

        if (picking) {
            val today = LocalDate.now(LISBON)
            val state = rememberDatePickerState(
                initialSelectedDateMillis = date?.let { LocalDate.parse(it).atStartOfDay().toInstant(ZoneOffset.UTC).toEpochMilli() },
                yearRange = today.year..today.year + 2,
                selectableDates = object : SelectableDates {
                    override fun isSelectableDate(utcTimeMillis: Long) =
                        !Instant.ofEpochMilli(utcTimeMillis).atZone(ZoneOffset.UTC).toLocalDate().isBefore(today)
                },
            )
            DatePickerDialog(
                { picking = false },
                confirmButton = {
                    TextButton({
                        state.selectedDateMillis?.let { date = Instant.ofEpochMilli(it).atZone(ZoneOffset.UTC).toLocalDate().toString() }
                        picking = false
                    }, enabled = state.selectedDateMillis != null) { Text("Choose") }
                },
                dismissButton = { TextButton({ picking = false }) { Text("Cancel") } },
            ) { DatePicker(state, Modifier.verticalScroll(rememberScrollState()), title = null, headline = null, showModeToggle = false) }
        }
    }
}

/** The next month as cards to swipe through. The calendar covers later dates. */
@Composable
private fun Days(chosen: String?, onChoose: (String) -> Unit) {
    val haptic = LocalHapticFeedback.current
    val today = remember { LocalDate.now(LISBON) }
    LazyRow(
        Modifier.layout { m, c ->
            val edge = 18.dp.roundToPx()
            val row = m.measure(c.copy(minWidth = c.maxWidth + 2 * edge, maxWidth = c.maxWidth + 2 * edge))
            layout(c.maxWidth, row.height) { row.place(-edge, 0) }
        },
        contentPadding = PaddingValues(horizontal = 18.dp), horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        items(30) { i ->
            val day = today.plusDays(i.toLong())
            val on = day.toString() == chosen
            val back by animateColorAsState(if (on) MaterialTheme.colorScheme.secondary else MaterialTheme.colorScheme.surfaceContainerHighest, label = "day")
            val ink = if (on) MaterialTheme.colorScheme.onSecondary else Ink
            Column(
                Modifier.width(62.dp).clip(MaterialTheme.shapes.medium).background(back)
                    .selectable(on, role = Role.RadioButton) { haptic.performHapticFeedback(HapticFeedbackType.SegmentTick); onChoose(day.toString()) }
                    .padding(vertical = 10.dp).clearAndSetSemantics { contentDescription = showDate(day.toString()); selected = on },
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Text(if (i == 0) "Today" else day.format(weekday), color = ink, fontSize = 13.sp)
                Text("${day.dayOfMonth}", color = ink, style = MaterialTheme.typography.titleLarge)
                Text(day.format(month), color = ink, fontSize = 13.sp)
            }
        }
    }
}

private val shortDate = DateTimeFormatter.ofPattern("EEEE, MMMM d", Locale.US)
private val weekday = DateTimeFormatter.ofPattern("EEE", Locale.US)
private val month = DateTimeFormatter.ofPattern("MMM", Locale.US)
private val steps = listOf("Choose your time", "Where we meet", "Your details", "Check and pay")

@Composable
private fun Stepper(value: Int, min: Int, onChange: (Int) -> Unit) = Row(verticalAlignment = Alignment.CenterVertically) {
    val haptic = LocalHapticFeedback.current
    fun set(v: Int) { haptic.performHapticFeedback(HapticFeedbackType.SegmentTick); onChange(v) }
    FilledTonalIconButton({ set(value - 1) }, Modifier.size(48.dp), enabled = value > min) { Icon(Icons.Filled.Remove, "Fewer guests") }
    Box(Modifier.width(56.dp).semantics { liveRegion = LiveRegionMode.Polite }, Alignment.Center) { Rolling("$value", MaterialTheme.typography.titleLarge) }
    FilledTonalIconButton({ set(value + 1) }, Modifier.size(48.dp), enabled = value < MAX_GUESTS) { Icon(Icons.Filled.Add, "More guests") }
}

@Composable
fun Field(
    value: String, onChange: (String) -> Unit, label: String, type: KeyboardType,
    caps: KeyboardCapitalization = KeyboardCapitalization.None, modifier: Modifier = Modifier.fillMaxWidth(),
    fill: ContentType? = null, hint: String? = null, last: Boolean = false,
) = OutlinedTextField(
    value, { onChange(it.take(200)) },
    // Lets the phone offer the guest's own name, email and number.
    modifier.padding(top = 8.dp).semantics { if (fill != null) contentType = fill },
    label = { Text(label) }, singleLine = true, supportingText = hint?.let { { Text(it) } },
    shape = MaterialTheme.shapes.medium,
    keyboardOptions = KeyboardOptions(caps, keyboardType = type, imeAction = if (last) ImeAction.Done else ImeAction.Next),
    colors = OutlinedTextFieldDefaults.colors(focusedBorderColor = Accent, focusedLabelColor = Accent, cursorColor = Accent),
)

@Composable
private fun Choice(selected: Boolean, title: String, detail: String?, price: String, onClick: () -> Unit) = Row(
    Modifier.fillMaxWidth().clip(MaterialTheme.shapes.small).selectable(selected, role = Role.RadioButton, onClick = onClick).padding(vertical = 12.dp),
    verticalAlignment = Alignment.CenterVertically,
) {
    RadioButton(selected, null, colors = RadioButtonDefaults.colors(selectedColor = Accent))
    Column(Modifier.weight(1f).padding(horizontal = 12.dp)) {
        Text(title, fontWeight = FontWeight.SemiBold)
        if (detail != null) Text(detail, color = Muted, fontSize = 14.sp)
    }
    Text(price, fontWeight = FontWeight.Bold)
}

@Composable
private fun Sum(label: String, value: String, strong: Boolean = false) = Row(Modifier.fillMaxWidth().padding(vertical = 4.dp)) {
    val weight = if (strong) FontWeight.ExtraBold else FontWeight.Normal
    Text(label, Modifier.weight(1f), fontWeight = weight, fontSize = if (strong) 18.sp else 16.sp)
    Text(value, fontWeight = weight, fontSize = if (strong) 18.sp else 16.sp)
}
