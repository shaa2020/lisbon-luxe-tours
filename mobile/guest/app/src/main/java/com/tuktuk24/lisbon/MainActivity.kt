package com.tuktuk24.lisbon

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.AnimatedVisibilityScope
import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.SharedTransitionLayout
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ChatBubble
import androidx.compose.material.icons.filled.ConfirmationNumber
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.ConfirmationNumber
import androidx.compose.material.icons.outlined.Explore
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.SnackbarResult
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.unit.dp
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavBackStackEntry
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavGraphBuilder
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent { TukTukTheme { App() } }
    }
}

private class Tab(val route: String, val label: String, val icon: ImageVector, val selectedIcon: ImageVector)

private val tabs = listOf(
    Tab("tours", "Tours", Icons.Outlined.Explore, Icons.Filled.Explore),
    Tab("trips", "My trips", Icons.Outlined.ConfirmationNumber, Icons.Filled.ConfirmationNumber),
    Tab("help", "Help", Icons.Outlined.ChatBubbleOutline, Icons.Filled.ChatBubble),
)

fun NavHostController.openTab(route: String) = navigate(route) {
    popUpTo(graph.findStartDestination().id) { saveState = true }
    launchSingleTop = true
    restoreState = true
}

/** Lets photos on this screen travel to the next one. */
private fun NavGraphBuilder.screen(route: String, content: @Composable AnimatedVisibilityScope.(NavBackStackEntry) -> Unit) =
    composable(route) { entry -> CompositionLocalProvider(LocalScreen provides this) { content(entry) } }

private fun isTab(entry: NavBackStackEntry) = tabs.any { it.route == entry.destination.route }

@OptIn(ExperimentalSharedTransitionApi::class)
@Composable
private fun App(model: AppModel = viewModel()) {
    val nav = rememberNavController()
    val entry by nav.currentBackStackEntryAsState()
    val route = entry?.destination?.route
    val onTab = route == null || tabs.any { it.route == route }
    val wide = LocalConfiguration.current.screenWidthDp >= 600
    val haptic = LocalHapticFeedback.current
    val snackbar = remember { SnackbarHostState() }

    LifecycleResumeEffect(Unit) {
        model.refreshTrips()
        onPauseOrDispose { }
    }
    LaunchedEffect(model.failed, model.catalog == null) {
        if (model.failed && model.catalog != null &&
            snackbar.showSnackbar("No internet. Showing the last saved tours.", "Try again", duration = SnackbarDuration.Long) == SnackbarResult.ActionPerformed
        ) model.refresh()
    }

    fun choose(tab: Tab) {
        if (tab.route == route) return
        haptic.performHapticFeedback(HapticFeedbackType.SegmentTick)
        nav.openTab(tab.route)
    }

    Scaffold(
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        containerColor = Paper,
        // Only on the tabs: deeper screens have their main button at the bottom.
        snackbarHost = { if (onTab) SnackbarHost(snackbar) },
        bottomBar = {
            if (!wide) AnimatedVisibility(onTab, enter = expandVertically() + fadeIn(), exit = shrinkVertically() + fadeOut()) {
                NavigationBar {
                    tabs.forEach { t ->
                        val here = route == t.route
                        NavigationBarItem(here, { choose(t) }, { Icon(if (here) t.selectedIcon else t.icon, null) }, label = { Text(t.label) })
                    }
                }
            }
        },
    ) { pad ->
        Row(Modifier.padding(pad).consumeWindowInsets(pad)) {
            // Tablets and phones on their side get the menu at the edge instead.
            if (wide) AnimatedVisibility(onTab) {
                NavigationRail(containerColor = Paper) {
                    Spacer(Modifier.height(12.dp))
                    tabs.forEach { t ->
                        val here = route == t.route
                        NavigationRailItem(here, { choose(t) }, { Icon(if (here) t.selectedIcon else t.icon, null) }, label = { Text(t.label) })
                    }
                }
            }
            SharedTransitionLayout(
                Modifier.weight(1f).windowInsetsPadding(
                    WindowInsets.displayCutout.union(WindowInsets.navigationBars)
                        .only(if (wide && onTab) WindowInsetsSides.End else WindowInsetsSides.Horizontal),
                ),
            ) {
                CompositionLocalProvider(LocalShared provides this) {
                    NavHost(
                        nav, "tours",
                        // Tabs fade into each other; deeper screens slide in and follow the back gesture out.
                        enterTransition = { if (isTab(targetState)) fadeIn(tween(220, 80)) + scaleIn(tween(220, 80), 0.97f) else slideInHorizontally { it / 4 } + fadeIn() },
                        exitTransition = { if (isTab(targetState)) fadeOut(tween(90)) else slideOutHorizontally { -it / 8 } + fadeOut() },
                        popEnterTransition = { if (isTab(initialState)) fadeIn(tween(220, 80)) else slideInHorizontally { -it / 8 } + fadeIn() },
                        popExitTransition = { if (isTab(initialState)) fadeOut(tween(90)) else scaleOut(targetScale = 0.92f) + slideOutHorizontally { it / 4 } + fadeOut() },
                    ) {
                        screen("tours") { ToursScreen(model) { nav.navigate("tour/$it") } }
                        screen("trips") { TripsScreen(model) { nav.openTab("tours") } }
                        screen("help") { HelpScreen(model) }
                        screen("tour/{slug}") { e ->
                            TourScreen(model, e.arguments?.getString("slug").orEmpty(), nav::popBackStack) { nav.navigate("book/$it") }
                        }
                        screen("book/{slug}") { e ->
                            BookScreen(model, e.arguments?.getString("slug").orEmpty(), nav::popBackStack) {
                                nav.popBackStack("tours", false)
                                nav.openTab("trips")
                            }
                        }
                    }
                }
            }
        }
    }
}
