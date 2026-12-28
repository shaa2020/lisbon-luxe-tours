package com.tuktuk24.lisbon

import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollToNodeAction
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTextReplacement
import androidx.lifecycle.Lifecycle
import androidx.test.core.app.ApplicationProvider
import coil3.ImageLoader
import coil3.SingletonImageLoader
import coil3.request.allowHardware
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.ConscryptMode
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowDialog
import java.io.File

/**
 * Walks through the app and saves a picture of each screen. Runs only when asked:
 * ./gradlew testDebugUnitTest -Pshots=/some/folder -PtestSite=http://localhost:8080
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@ConscryptMode(ConscryptMode.Mode.OFF)
@Config(sdk = [35])
abstract class Screens {
    init {
        SingletonImageLoader.setUnsafe(ImageLoader.Builder(ApplicationProvider.getApplicationContext()).allowHardware(false).components { add(coil3.decode.BitmapFactoryDecoder.Factory()) }.build())
        assumeTrue(System.getProperty("shots").orEmpty().isNotEmpty())
    }

    @get:Rule val ui = createAndroidComposeRule<MainActivity>()

    private fun wait(text: String, seconds: Long = 40) =
        ui.waitUntil(seconds * 1000) { ui.onAllNodesWithText(text, true).fetchSemanticsNodes().isNotEmpty() }

    /** Pictures of the tours arrive from the internet, so real time has to pass. */
    private fun shot(name: String, settle: Int = 6) {
        repeat(settle * 5) { Thread.sleep(200); ui.waitForIdle() }
        val screen = ui.activity.window.decorView
        val picture = Bitmap.createBitmap(screen.width, screen.height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(picture)
        ui.runOnUiThread {
            // Photos fade in while they are drawn, so the first drawing only starts that.
            screen.draw(canvas)
            Thread.sleep(500)
            screen.draw(canvas)
            ShadowDialog.getLatestDialog()?.takeIf { it.isShowing }?.window?.decorView?.let {
                canvas.drawColor(0x66000000)
                canvas.translate((screen.width - it.width) / 2f, (screen.height - it.height) / 2f)
                it.draw(canvas)
            }
        }
        val dir = File(System.getProperty("shots")!!).apply { mkdirs() }
        File(dir, "$name.png").outputStream().use { picture.compress(Bitmap.CompressFormat.PNG, 100, it) }
    }

    /** The page itself, not the row of filters that swipes sideways. */
    private val down = hasScrollToNodeAction() and SemanticsMatcher.keyIsDefined(SemanticsProperties.VerticalScrollAxisRange)

    protected fun walk(p: String, days: Long) {
        wait("Lisbon Historic City Tour", 60)
        shot("$p-1-tours", 12)
        ui.onNode(down).performScrollToNode(hasText("Belém Tour"))
        shot("$p-1b-more", 4)
        ui.onNodeWithText("Belém Tour").performClick()
        wait("Check times")
        shot("$p-2-tour")
        ui.onNode(down).performScrollToNode(hasText("Ask us on WhatsApp", true))
        shot("$p-2b-scrolled", 1)
        ui.onNodeWithText("Check times").performClick()
        wait("Which day?")
        shot("$p-3-book", 1)
        ui.onNodeWithText("Next").performClick()
        wait("Please choose a date.")
        ui.onNodeWithText("Calendar").performClick()
        wait("Cancel")
        shot("$p-4-date", 1)
        ui.onNodeWithText("Cancel").performClick()
        val day = java.time.LocalDate.now(LISBON).plusDays(days)
        ui.onNode(hasContentDescription(showDate(day.toString()))).performScrollTo().performClick()
        wait("10:30 AM")
        ui.onNodeWithText("10:30 AM").performScrollTo().performClick()
        shot("$p-5a-time", 1)
        ui.onNodeWithText("Next").performClick()
        wait("Pick me up at my hotel")
        ui.onNodeWithText("Next").performClick()
        wait("Please choose where")
        ui.onNodeWithText("Pick me up at my hotel").performScrollTo().performClick()
        wait("Hotel name")
        fun type(label: String, value: String) =
            ui.onNode(hasSetTextAction() and hasText(label, true)).performScrollTo().performTextReplacement(value)
        type("Hotel name", "Rua Augusta 100, Lisbon")
        shot("$p-5b-where", 1)
        ui.onNodeWithText("Next").performClick()
        wait("Full name")
        listOf("Full name" to "Test Guest", "Email" to "guest@example.com", "WhatsApp number" to "+1 555 010 0000").forEach { (l, v) -> type(l, v) }
        // Turning the phone must not lose what the guest typed.
        ui.activityRule.scenario.recreate()
        wait("Test Guest")
        shot("$p-6-details", 1)
        ui.onNodeWithText("Next").performClick()
        wait("How much now?")
        ui.onNodeWithText("Pay 20% now").performScrollTo().performClick()
        shot("$p-7-pay", 1)
        ui.onNode(hasText("Pay €", true)).performClick()
        runCatching { wait("Reference:", 15) }.onFailure { shot("$p-fail", 1); throw it }
        shot("$p-8-trip", 1)
        // The guest pays on the payment page, then comes back to the app.
        val trip = Data(ui.activity).trips.first()
        check(trip.payUrl!!.endsWith("/booking/pay/" + trip.id))
        java.net.URL("http://localhost:8090/pay/" + trip.sessionId).readText()
        ui.activityRule.scenario.moveToState(Lifecycle.State.STARTED).moveToState(Lifecycle.State.RESUMED)
        wait("Deposit paid")
        shot("$p-8b-paid", 1)
        ui.onNodeWithText("Booked on our website?", true).performScrollTo().performClick()
        wait("Add your booking")
        shot("$p-8c-add", 1)
        ui.activity.runOnUiThread { ShadowDialog.getLatestDialog().onBackPressed() }
        ui.waitForIdle()
        ui.onNodeWithText("Help").performClick()
        wait("Common questions")
        shot("$p-9-help", 1)
    }

}

// One class per size, so each starts like a freshly installed app.
@Config(qualifiers = "w360dp-h640dp-night-xxhdpi") class ScreensSmallTest : Screens() { @Test fun small() = walk("small", 1) }
@Config(qualifiers = "w411dp-h731dp-420dpi") class ScreensPhoneTest : Screens() { @Test fun phone() = walk("phone", 2) }
@Config(qualifiers = "w800dp-h1280dp-xhdpi") class ScreensTabletTest : Screens() { @Test fun tablet() = walk("tablet", 3) }
