package com.tuktuk24.lisbon

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowRight
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.Email
import androidx.compose.material.icons.outlined.Language
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.Phone
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HelpScreen(model: AppModel) {
    val context = LocalContext.current
    val s = model.catalog?.settings ?: Settings()
    var open by rememberSaveable { mutableStateOf("") }
    val scroll = TopAppBarDefaults.pinnedScrollBehavior()
    Column(Modifier.fillMaxSize().nestedScroll(scroll.nestedScrollConnection)) {
        TopBar("Help", scroll = scroll)
        LazyColumn(Modifier.fillMaxSize(), contentPadding = PaddingValues(bottom = 24.dp)) {
            item {
                Section("Talk to us") {
                    Line(Icons.Outlined.ChatBubbleOutline, "WhatsApp", "The quickest way to reach us") { context.whatsapp(s, "Hi TukTuk24! I have a question.") }
                    Line(Icons.Outlined.Phone, "Call", s.phone) { context.call(s) }
                    Line(Icons.Outlined.Email, "Email", s.email) { context.email(s, "Question from the TukTuk24 app") }
                }
            }
            val faqs = model.catalog?.faqs.orEmpty()
            if (faqs.isNotEmpty()) item {
                Section("Common questions") {
                    faqs.forEach { f ->
                        val shown = open == f.question
                        if (f != faqs.first()) HorizontalDivider(color = Line)
                        Row(
                            Modifier.fillMaxWidth().clickable { open = if (shown) "" else f.question }.heightIn(min = 52.dp).padding(vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(f.question, Modifier.weight(1f), fontWeight = FontWeight.SemiBold)
                            val turn by animateFloatAsState(if (shown) 180f else 0f, label = "arrow")
                            Icon(Icons.Filled.ExpandMore, if (shown) "Close" else "Open", Modifier.graphicsLayer { rotationZ = turn }, Muted)
                        }
                        AnimatedVisibility(shown) { Text(f.answer, Modifier.padding(bottom = 14.dp), Muted) }
                    }
                }
            }
            item {
                Section("About") {
                    Line(Icons.Outlined.Description, "Terms and cancellation") { context.openPage(BuildConfig.SITE + "/terms") }
                    Line(Icons.Outlined.Lock, "Privacy policy") { context.openPage(BuildConfig.SITE + "/privacy") }
                    Line(Icons.Outlined.Language, "Our website") { context.openPage(BuildConfig.SITE + "/") }
                    Text("App version ${BuildConfig.VERSION_NAME}", Modifier.padding(top = 8.dp), Muted)
                }
            }
        }
    }
}

@Composable
private fun Line(icon: ImageVector, title: String, detail: String? = null, onClick: () -> Unit) = Row(
    Modifier.fillMaxWidth().clip(MaterialTheme.shapes.small).clickable(onClick = onClick).heightIn(min = 56.dp).padding(vertical = 8.dp),
    verticalAlignment = Alignment.CenterVertically,
) {
    Box(Modifier.size(40.dp).background(MaterialTheme.colorScheme.secondaryContainer, CircleShape), Alignment.Center) {
        Icon(icon, null, Modifier.size(20.dp), MaterialTheme.colorScheme.onSecondaryContainer)
    }
    Column(Modifier.weight(1f).padding(horizontal = 14.dp)) {
        Text(title, fontWeight = FontWeight.SemiBold)
        if (!detail.isNullOrBlank()) Text(detail, color = Muted, fontSize = 14.sp)
    }
    Icon(Icons.AutoMirrored.Filled.KeyboardArrowRight, null, tint = Muted)
}
