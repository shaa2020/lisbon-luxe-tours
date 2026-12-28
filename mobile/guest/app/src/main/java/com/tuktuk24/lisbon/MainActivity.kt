package com.tuktuk24.lisbon

import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.ConfirmationNumber
import androidx.compose.material.icons.outlined.Explore
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.light(Color.TRANSPARENT, Color.BLACK),
        )
        setContent { TukTukTheme { App() } }
    }
}

private val tabs = listOf(
    Triple("tours", "Tours", Icons.Outlined.Explore),
    Triple("trips", "My trips", Icons.Outlined.ConfirmationNumber),
    Triple("help", "Help", Icons.Outlined.ChatBubbleOutline),
)

fun NavHostController.openTab(route: String) = navigate(route) {
    popUpTo(graph.findStartDestination().id) { saveState = true }
    launchSingleTop = true
    restoreState = true
}

@Composable
private fun App(model: AppModel = viewModel()) {
    val nav = rememberNavController()
    val entry by nav.currentBackStackEntryAsState()
    val route = entry?.destination?.route

    LifecycleResumeEffect(Unit) {
        model.refreshTrips()
        onPauseOrDispose { }
    }

    Scaffold(
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        containerColor = Paper,
        bottomBar = {
            if (route == null || tabs.any { it.first == route }) {
                NavigationBar(containerColor = White) {
                    tabs.forEach { (to, label, icon) ->
                        NavigationBarItem(
                            selected = route == to,
                            onClick = { nav.openTab(to) },
                            icon = { Icon(icon, null) },
                            label = { Text(label) },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = White, indicatorColor = Red, selectedTextColor = Ink,
                                unselectedIconColor = Muted, unselectedTextColor = Muted,
                            ),
                        )
                    }
                }
            }
        },
    ) { pad ->
        NavHost(nav, "tours", Modifier.padding(pad).consumeWindowInsets(pad)) {
            composable("tours") { ToursScreen(model) { nav.navigate("tour/$it") } }
            composable("trips") { TripsScreen(model, onBrowse = { nav.openTab("tours") }) }
            composable("help") { HelpScreen(model) }
            composable("tour/{slug}") { e ->
                TourScreen(model, e.arguments?.getString("slug").orEmpty(), nav::popBackStack) { nav.navigate("book/$it") }
            }
            composable("book/{slug}") { e ->
                BookScreen(model, e.arguments?.getString("slug").orEmpty(), nav::popBackStack) {
                    nav.popBackStack("tours", false)
                    nav.openTab("trips")
                }
            }
        }
    }
}
