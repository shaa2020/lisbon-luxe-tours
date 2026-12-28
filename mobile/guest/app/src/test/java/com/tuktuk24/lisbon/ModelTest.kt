package com.tuktuk24.lisbon

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.LocalDateTime

class ModelTest {
    private val s = Settings(pickupFeeCents = 2000, groupDiscount = true, tiers = listOf(Tier(5, 10.0)))

    @Test fun pricesMatchTheWebsite() {
        assertEquals(14000, quote(70.0, 2, true, false, s).totalCents)
        assertEquals(33500, quote(70.0, 5, true, true, s).totalCents)
        assertEquals(37000, quote(70.0, 5, true, true, s.copy(groupDiscount = false)).totalCents)
        assertEquals(3300, quote(33.0, 4, false, false, s).totalCents)
    }

    @Test fun lateTimesAreClosed() {
        val now = LocalDateTime.of(2027, 1, 5, 12, 30)
        assertTrue(isTooSoon(LocalDate.of(2027, 1, 5), "10:30", 1, now))
        assertTrue(isTooSoon(LocalDate.of(2027, 1, 5), "13:00", 1, now))
        assertFalse(isTooSoon(LocalDate.of(2027, 1, 5), "15:00", 1, now))
        assertTrue(isTooSoon(LocalDate.of(2027, 1, 6), "09:00", 24, now))
    }

    @Test fun lengthsAreShort() {
        fun tour(vararg o: Pair<String, Int>) = Tour(
            "1", "a", "A – B", "", "9 h", 1.0, null, true, "", "", "", emptyList(), emptyList(), emptyList(), emptyList(),
            o.map { TourOption(it.first, it.first, it.second, 10.0, null) },
        ).length
        assertEquals("9 h", tour())
        assertEquals("1.5 to 2 Hours", tour("2 Hours" to 120, "1.5 Hours" to 90))
        assertEquals("90 minutes to 2 Hours", tour("90 minutes" to 90, "2 Hours" to 120))
        assertEquals("2 Hours", tour("2 Hours" to 120))
    }

    @Test fun textIsEasyToRead() {
        assertEquals("€70", euros(7000))
        assertEquals("€39.50", euros(3950))
        assertEquals("Start", stopTime("00:00"))
        assertEquals("1h 05", stopTime("01:05"))
        assertEquals("17:00", stopTime("17:00"))
        assertEquals("5:00 PM", showTime("17:00"))
    }
}
