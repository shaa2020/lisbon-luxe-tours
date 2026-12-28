package com.tuktuk24.lisbon

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.Email
import androidx.compose.material.icons.outlined.Phone
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

@Composable
fun HelpScreen(model: AppModel) {
    val context = LocalContext.current
    val s = model.catalog?.settings ?: Settings()
    var open by rememberSaveable { mutableStateOf("") }
    Column(Modifier.fillMaxSize()) {
        TopBar("Help")
        LazyColumn(Modifier.fillMaxSize()) {
            item {
                Section("Talk to us") {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        SideButton("WhatsApp", Icons.Outlined.ChatBubbleOutline, Modifier.fillMaxWidth()) {
                            context.whatsapp(s, "Hi TukTuk24! I have a question.")
                        }
                        SideButton("Call ${s.phone}", Icons.Outlined.Phone, Modifier.fillMaxWidth()) { context.call(s) }
                        SideButton("Email", Icons.Outlined.Email, Modifier.fillMaxWidth()) { context.email(s, "Question from the TukTuk24 app") }
                    }
                }
            }
            val faqs = model.catalog?.faqs.orEmpty()
            if (faqs.isNotEmpty()) item {
                Section("Common questions") {
                    faqs.forEach { f ->
                        val shown = open == f.question
                        HorizontalDivider(color = Line)
                        Row(
                            Modifier.fillMaxWidth().clickable { open = if (shown) "" else f.question }.heightIn(min = 52.dp).padding(vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(f.question, Modifier.weight(1f), fontWeight = FontWeight.SemiBold)
                            Icon(if (shown) Icons.Filled.ExpandLess else Icons.Filled.ExpandMore, if (shown) "Close" else "Open", tint = Muted)
                        }
                        AnimatedVisibility(shown) { Text(f.answer, Modifier.padding(bottom = 14.dp), Muted) }
                    }
                }
            }
            item {
                Section("About") {
                    listOf("Terms and cancellation" to "/terms", "Privacy policy" to "/privacy", "Our website" to "/").forEach { (label, path) ->
                        Text(
                            label, Modifier.fillMaxWidth().clickable { context.openPage(BuildConfig.SITE + path) }.padding(vertical = 14.dp),
                            fontWeight = FontWeight.SemiBold,
                        )
                    }
                    Text("App version ${BuildConfig.VERSION_NAME}", Modifier.padding(top = 8.dp), Muted)
                }
            }
        }
    }
}
