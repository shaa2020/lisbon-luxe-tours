package com.tuktuk24.lisbon

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibilityScope
import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.SharedTransitionScope
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.TopAppBarScrollBehavior
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import coil3.request.ImageRequest
import coil3.request.crossfade

val Red = Color(0xFFE1251B)
private val DarkInk = Color(0xFF111111)

// Every colour below follows the phone's light or dark mode.
val Ink: Color @Composable @ReadOnlyComposable get() = MaterialTheme.colorScheme.onSurface
val Muted: Color @Composable @ReadOnlyComposable get() = MaterialTheme.colorScheme.onSurfaceVariant
val Line: Color @Composable @ReadOnlyComposable get() = MaterialTheme.colorScheme.outlineVariant
val Paper: Color @Composable @ReadOnlyComposable get() = MaterialTheme.colorScheme.background
val Sheet: Color @Composable @ReadOnlyComposable get() = MaterialTheme.colorScheme.surfaceContainerLow
val Alert: Color @Composable @ReadOnlyComposable get() = MaterialTheme.colorScheme.error
val Accent: Color @Composable @ReadOnlyComposable get() = MaterialTheme.colorScheme.tertiary
val Green: Color @Composable @ReadOnlyComposable get() = if (isSystemInDarkTheme()) Color(0xFF7CD9A4) else Color(0xFF14703E)

private val light = lightColorScheme(
    primary = Red, onPrimary = Color.White, primaryContainer = Color(0xFFFDE8E6), onPrimaryContainer = Color(0xFF8E120B),
    secondary = DarkInk, onSecondary = Color.White, secondaryContainer = Color(0xFFFDE0DD), onSecondaryContainer = Color(0xFF8E120B),
    tertiary = Red, onTertiary = Color.White,
    background = Color(0xFFF5F5F7), onBackground = DarkInk, surface = Color(0xFFF5F5F7), onSurface = DarkInk, onSurfaceVariant = Color(0xFF5F5F63),
    surfaceContainerLowest = Color.White, surfaceContainerLow = Color.White, surfaceContainer = Color.White,
    surfaceContainerHigh = Color.White, surfaceContainerHighest = Color(0xFFEBEBEE),
    outline = Color(0xFF8C8C91), outlineVariant = Color(0xFFE3E3E6), error = Color(0xFFB81A12), onError = Color.White,
    inverseSurface = DarkInk, inverseOnSurface = Color.White, inversePrimary = Color(0xFFFF8A80),
)
private val dark = darkColorScheme(
    primary = Red, onPrimary = Color.White, primaryContainer = Color(0xFF5A1611), onPrimaryContainer = Color(0xFFFFDAD5),
    secondary = Color(0xFFEDEDEF), onSecondary = DarkInk, secondaryContainer = Color(0xFF5A1611), onSecondaryContainer = Color(0xFFFFDAD5),
    tertiary = Color(0xFFFF8A80), onTertiary = DarkInk,
    background = Color(0xFF101011), onBackground = Color(0xFFEDEDEF), surface = Color(0xFF101011), onSurface = Color(0xFFEDEDEF),
    onSurfaceVariant = Color(0xFFB0B0B6),
    surfaceContainerLowest = Color(0xFF0B0B0C), surfaceContainerLow = Color(0xFF1B1B1D), surfaceContainer = Color(0xFF1B1B1D),
    surfaceContainerHigh = Color(0xFF242427), surfaceContainerHighest = Color(0xFF303034),
    outline = Color(0xFF8C8C91), outlineVariant = Color(0xFF38383C), error = Color(0xFFFF8A80), onError = DarkInk,
    inverseSurface = Color(0xFFEDEDEF), inverseOnSurface = DarkInk, inversePrimary = Red,
)

private val Archivo = FontFamily(Font(R.font.archivo, FontWeight.ExtraBold))
private fun title(size: Int, line: Int) =
    TextStyle(fontFamily = Archivo, fontWeight = FontWeight.ExtraBold, fontSize = size.sp, lineHeight = line.sp)

@Composable
fun TukTukTheme(content: @Composable () -> Unit) = MaterialTheme(
    colorScheme = if (isSystemInDarkTheme()) dark else light,
    typography = Typography(
        headlineMedium = title(28, 34), titleLarge = title(20, 26), titleMedium = title(17, 22),
    ),
    shapes = Shapes(small = RoundedCornerShape(10.dp), medium = RoundedCornerShape(14.dp), large = RoundedCornerShape(20.dp)),
    content = { CompositionLocalProvider(LocalContentColor provides MaterialTheme.colorScheme.onSurface, content) },
)

/** Android's own top bar: level with the page, and lifted once the page scrolls under it. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TopBar(
    title: String? = null, onBack: (() -> Unit)? = null, scroll: TopAppBarScrollBehavior? = null,
    actions: @Composable RowScope.() -> Unit = {},
) = TopAppBar(
    title = {
        if (title == null) Image(painterResource(R.drawable.logo), "TukTuk24", Modifier.height(19.dp))
        else Text(title, Modifier.semantics { heading() }, style = MaterialTheme.typography.titleLarge, maxLines = 1, overflow = TextOverflow.Ellipsis)
    },
    navigationIcon = { if (onBack != null) IconButton(onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "Back") } },
    actions = actions, scrollBehavior = scroll,
    colors = TopAppBarDefaults.topAppBarColors(containerColor = Paper, scrolledContainerColor = Sheet),
)

/** Keeps lines readable on tablets. */
@Composable
fun Centered(modifier: Modifier = Modifier, content: @Composable () -> Unit) =
    Box(modifier.fillMaxWidth(), Alignment.TopCenter) { Box(Modifier.widthIn(max = 720.dp).fillMaxWidth()) { content() } }

@Composable
fun Section(title: String?, content: @Composable () -> Unit) = Centered(Modifier.padding(start = 16.dp, end = 16.dp, top = 12.dp)) {
    Surface(Modifier.fillMaxWidth(), MaterialTheme.shapes.large, Sheet) {
        Column(Modifier.padding(18.dp)) {
            if (title != null) Heading(title, Modifier.padding(bottom = 12.dp))
            content()
        }
    }
}

@Composable
fun Heading(text: String, modifier: Modifier = Modifier) =
    Text(text, modifier.semantics { heading() }, style = MaterialTheme.typography.titleLarge)

@Composable
fun MainButton(text: String, modifier: Modifier = Modifier, busy: Boolean = false, enabled: Boolean = true, onClick: () -> Unit) =
    Button(onClick, modifier.heightIn(min = 54.dp), enabled && !busy) {
        if (busy) CircularProgressIndicator(Modifier.size(20.dp), Muted, 2.dp)
        else Text(text, fontWeight = FontWeight.Bold, fontSize = 16.sp)
    }

@Composable
fun SideButton(text: String, icon: ImageVector? = null, modifier: Modifier = Modifier, onClick: () -> Unit) =
    FilledTonalButton(
        onClick, modifier.heightIn(min = 48.dp),
        colors = ButtonDefaults.filledTonalButtonColors(MaterialTheme.colorScheme.surfaceContainerHighest, Ink),
        contentPadding = PaddingValues(horizontal = 16.dp),
    ) {
        if (icon != null) Icon(icon, null, Modifier.padding(end = 8.dp).size(18.dp), Accent)
        Text(text, fontWeight = FontWeight.SemiBold)
    }

@Composable
fun Message(icon: ImageVector, title: String, text: String, button: String?, onClick: () -> Unit = {}) = Column(
    Modifier.fillMaxWidth().padding(horizontal = 32.dp, vertical = 56.dp),
    Arrangement.spacedBy(10.dp), Alignment.CenterHorizontally,
) {
    Box(Modifier.size(72.dp).background(MaterialTheme.colorScheme.secondaryContainer, CircleShape), Alignment.Center) {
        Icon(icon, null, Modifier.size(32.dp), MaterialTheme.colorScheme.onSecondaryContainer)
    }
    Text(title, Modifier.padding(top = 6.dp), style = MaterialTheme.typography.titleLarge, textAlign = TextAlign.Center)
    Text(text, color = Muted, textAlign = TextAlign.Center)
    if (button != null) MainButton(button, Modifier.padding(top = 8.dp), onClick = onClick)
}

/** A number or price that rolls to its new value. */
@Composable
fun Rolling(text: String, style: TextStyle, modifier: Modifier = Modifier) = AnimatedContent(
    text, modifier, { (slideInVertically { it / 2 } + fadeIn()) togetherWith (slideOutVertically { -it / 2 } + fadeOut()) }, label = "value",
) { Text(it, style = style, maxLines = 1) }

// ---- Photos ----

@OptIn(ExperimentalSharedTransitionApi::class)
val LocalShared = staticCompositionLocalOf<SharedTransitionScope?> { null }
val LocalScreen = staticCompositionLocalOf<AnimatedVisibilityScope?> { null }

/** The same photo on two screens moves from one to the other. */
@OptIn(ExperimentalSharedTransitionApi::class)
@Composable
fun Modifier.moves(key: String): Modifier {
    val shared = LocalShared.current ?: return this
    val screen = LocalScreen.current ?: return this
    return with(shared) { this@moves.sharedElement(rememberSharedContentState(key), screen) }
}

@Composable
fun Photo(url: String, modifier: Modifier) = AsyncImage(
    // The small picture from the list is shown at once while the large one loads.
    ImageRequest.Builder(LocalContext.current).data(url).memoryCacheKey(url).placeholderMemoryCacheKey(url).crossfade(true).build(),
    null, modifier.background(MaterialTheme.colorScheme.surfaceContainerHighest), contentScale = ContentScale.Crop,
)

/** Soft pulsing block, shown where content is about to appear. */
@Composable
fun Placeholder(modifier: Modifier) {
    val pulse by rememberInfiniteTransition(label = "loading")
        .animateFloat(1f, 0.45f, infiniteRepeatable(tween(800, easing = LinearEasing), RepeatMode.Reverse), label = "loading")
    Box(modifier.graphicsLayer { alpha = pulse }.background(MaterialTheme.colorScheme.surfaceContainerHighest, MaterialTheme.shapes.small))
}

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
    val bar = CustomTabColorSchemeParams.Builder().setToolbarColor(DarkInk.toArgb()).build()
    try {
        CustomTabsIntent.Builder().setShowTitle(true).setDefaultColorSchemeParams(bar).build().launchUrl(this, Uri.parse(url))
    } catch (_: ActivityNotFoundException) {
        openUrl(url)
    }
}

fun Context.whatsapp(s: Settings, text: String) = openUrl("https://wa.me/${s.whatsapp}?text=" + Uri.encode(text))
fun Context.call(s: Settings) = openUrl("tel:" + s.phone.replace(" ", ""))
fun Context.email(s: Settings, subject: String) = openUrl("mailto:${s.email}?subject=" + Uri.encode(subject))
