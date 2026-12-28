package com.tuktuk24.lisbon

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Shapes
import androidx.compose.material3.Text
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage

val Red = Color(0xFFE1251B)
val DeepRed = Color(0xFFB81A12)
val Ink = Color(0xFF111111)
val Muted = Color(0xFF5F5F63)
val Line = Color(0xFFE3E3E6)
val Paper = Color(0xFFF6F6F7)
val White = Color.White
val Green = Color(0xFF14703E)

private val Archivo = FontFamily(Font(R.font.archivo, FontWeight.ExtraBold))
private fun title(size: Int, line: Int) =
    androidx.compose.ui.text.TextStyle(fontFamily = Archivo, fontWeight = FontWeight.ExtraBold, fontSize = size.sp, lineHeight = line.sp)

@Composable
fun TukTukTheme(content: @Composable () -> Unit) = MaterialTheme(
    colorScheme = lightColorScheme(
        primary = Red, onPrimary = White, primaryContainer = Color(0xFFFDE8E6), onPrimaryContainer = DeepRed,
        secondary = Ink, onSecondary = White, secondaryContainer = Color(0xFFFDE8E6), onSecondaryContainer = Ink,
        background = Paper, onBackground = Ink, surface = White, onSurface = Ink, onSurfaceVariant = Muted,
        surfaceContainer = White, surfaceContainerHigh = White, surfaceContainerHighest = Paper,
        outline = Color(0xFF8C8C91), outlineVariant = Line, error = DeepRed,
    ),
    typography = Typography(
        headlineMedium = title(28, 32), titleLarge = title(21, 26), titleMedium = title(17, 22),
    ),
    shapes = Shapes(small = RoundedCornerShape(8.dp), medium = RoundedCornerShape(12.dp), large = RoundedCornerShape(16.dp)),
    content = content,
)

/** Black bar at the top of every screen, behind the clock. */
@Composable
fun TopBar(title: String? = null, onBack: (() -> Unit)? = null, actions: @Composable RowScope.() -> Unit = {}) {
    Row(
        Modifier.fillMaxWidth().background(Ink).statusBarsPadding().height(56.dp).padding(horizontal = if (onBack != null) 4.dp else 20.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (onBack != null) IconButton(onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back", tint = White) }
        if (title == null) {
            Image(painterResource(R.drawable.logo_light), "TukTuk24", Modifier.height(20.dp))
        } else {
            Text(
                title, Modifier.weight(1f, false).semantics { heading() }, White,
                style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis,
            )
        }
        Row(Modifier.weight(1f), Arrangement.End, content = actions)
    }
}

/** Keeps lines readable on tablets. */
@Composable
fun Centered(modifier: Modifier = Modifier, content: @Composable () -> Unit) =
    Box(modifier.fillMaxWidth(), Alignment.TopCenter) { Box(Modifier.widthIn(max = 720.dp).fillMaxWidth()) { content() } }

@Composable
fun Heading(text: String, modifier: Modifier = Modifier) =
    Text(text, modifier.semantics { heading() }, style = MaterialTheme.typography.titleLarge)

@Composable
fun MainButton(text: String, modifier: Modifier = Modifier, busy: Boolean = false, enabled: Boolean = true, onClick: () -> Unit) =
    Button(onClick, modifier.heightIn(min = 52.dp), enabled && !busy, shape = RoundedCornerShape(12.dp)) {
        if (busy) CircularProgressIndicator(Modifier.size(20.dp), Muted, 2.dp)
        else Text(text, fontWeight = FontWeight.Bold, fontSize = 16.sp)
    }

@Composable
fun SideButton(text: String, icon: ImageVector? = null, modifier: Modifier = Modifier, onClick: () -> Unit) =
    OutlinedButton(
        onClick, modifier.heightIn(min = 48.dp), shape = RoundedCornerShape(12.dp),
        colors = ButtonDefaults.outlinedButtonColors(contentColor = Ink),
        contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 14.dp),
    ) {
        if (icon != null) Icon(icon, null, Modifier.padding(end = 8.dp).size(18.dp), Red)
        Text(text, fontWeight = FontWeight.SemiBold)
    }

@Composable
fun Message(title: String, text: String, button: String?, onClick: () -> Unit = {}) = Column(
    Modifier.fillMaxWidth().padding(horizontal = 32.dp, vertical = 56.dp),
    Arrangement.spacedBy(10.dp), Alignment.CenterHorizontally,
) {
    Text(title, style = MaterialTheme.typography.titleLarge, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
    Text(text, color = Muted, textAlign = androidx.compose.ui.text.style.TextAlign.Center)
    if (button != null) MainButton(button, Modifier.padding(top = 8.dp), onClick = onClick)
}

@Composable
fun Photo(url: String, modifier: Modifier) =
    AsyncImage(url, null, modifier.background(Line), contentScale = ContentScale.Crop)

// ---- Leaving the app ----

fun Context.openUrl(url: String) {
    try {
        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    } catch (_: ActivityNotFoundException) {
        Toast.makeText(this, "No app on this phone can open that.", Toast.LENGTH_LONG).show()
    }
}

/** Opens payment and policy pages in the phone's own browser, above the app. */
fun Context.openPage(url: String) {
    val bar = CustomTabColorSchemeParams.Builder().setToolbarColor(Ink.toArgb()).build()
    try {
        CustomTabsIntent.Builder().setShowTitle(true).setDefaultColorSchemeParams(bar).build().launchUrl(this, Uri.parse(url))
    } catch (_: ActivityNotFoundException) {
        openUrl(url)
    }
}

fun Context.whatsapp(s: Settings, text: String) = openUrl("https://wa.me/${s.whatsapp}?text=" + Uri.encode(text))
fun Context.call(s: Settings) = openUrl("tel:" + s.phone.replace(" ", ""))
fun Context.email(s: Settings, subject: String) = openUrl("mailto:${s.email}?subject=" + Uri.encode(subject))
