package com.tuktuk24.admin;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class LinksTest {
    @Test
    public void ourSiteStaysInTheApp() {
        assertTrue(Links.isOurs(Links.HOME));
        assertTrue(Links.isOurs("https://www.tuktuk24lisbon.com/admin/bookings"));
        assertTrue(Links.isOurs("https://TukTuk24Lisbon.com/admin"));
    }

    @Test
    public void lookalikesDoNot() {
        assertFalse(Links.isOurs("http://tuktuk24lisbon.com/admin"));
        assertFalse(Links.isOurs("https://tuktuk24lisbon.com.evil.example/admin"));
        assertFalse(Links.isOurs("https://tuktuk24lisbon.com@evil.example/admin"));
        assertFalse(Links.isOurs("https://user@tuktuk24lisbon.com/admin"));
        assertFalse(Links.isOurs("https://tuktuk24lisbon.com:8443/admin"));
        assertFalse(Links.isOurs("https://tickets.tuktuk24lisbon.com/"));
        assertFalse(Links.isOurs("javascript:alert(1)"));
        assertFalse(Links.isOurs(null));
    }

    @Test
    public void backLeavesTheAppFromTheStartPagesOnly() {
        assertTrue(Links.isStart(Links.HOME));
        assertTrue(Links.isStart("https://tuktuk24lisbon.com/admin/login?redirect=%2Fadmin"));
        assertFalse(Links.isStart("https://tuktuk24lisbon.com/admin/bookings"));
        assertFalse(Links.isStart("https://tuktuk24lisbon.com/"));
        assertFalse(Links.isStart(null));
    }

    @Test
    public void onlyOrdinaryLinksOpenOtherApps() {
        assertTrue(Links.mayOpenOutside("https://wa.me/351922024690"));
        assertTrue(Links.mayOpenOutside("tel:+351922024690"));
        assertTrue(Links.mayOpenOutside("MAILTO:a@b.pt"));
        assertFalse(Links.mayOpenOutside("intent://x#Intent;end"));
        assertFalse(Links.mayOpenOutside("file:///sdcard/x"));
        assertFalse(Links.mayOpenOutside("content://x"));
        assertFalse(Links.mayOpenOutside("javascript:alert(1)"));
        assertFalse(Links.mayOpenOutside(null));
    }

    @Test
    public void fileNamesAreMadeSafe() {
        assertEquals("bookings-2026-12-27.csv", Links.safeFileName("bookings-2026-12-27.csv"));
        assertEquals("_.._x.csv", Links.safeFileName("../../x.csv"));
        assertEquals("download", Links.safeFileName("  "));
        assertEquals("download", Links.safeFileName(null));
    }
}
