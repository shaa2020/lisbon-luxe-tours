package com.tuktuk24.admin;

import java.net.URI;
import java.util.Locale;

/** Decides which addresses stay in the app. Only our own https site does. */
final class Links {
    static final String ORIGIN = "https://tuktuk24lisbon.com";
    static final String HOME = ORIGIN + "/admin?source=android";

    private Links() {}

    static boolean isOurs(String url) {
        try {
            URI uri = new URI(url);
            String host = uri.getHost();
            if (host == null || !"https".equalsIgnoreCase(uri.getScheme())) return false;
            if (uri.getUserInfo() != null || (uri.getPort() != -1 && uri.getPort() != 443)) return false;
            host = host.toLowerCase(Locale.ROOT);
            return host.equals("tuktuk24lisbon.com") || host.equals("www.tuktuk24lisbon.com");
        } catch (Exception e) {
            return false;
        }
    }

    /** The dashboard and login page. Going back from them would only redirect here again, so Back leaves the app. */
    static boolean isStart(String url) {
        if (!isOurs(url)) return false;
        String path = URI.create(url).getPath().replaceAll("/+$", "");
        return path.equals("/admin") || path.equals("/admin/login");
    }

    /** Schemes a page may hand to another app. Never file:, content: or intent:. */
    static boolean mayOpenOutside(String url) {
        int colon = url == null ? -1 : url.indexOf(':');
        if (colon < 1) return false;
        switch (url.substring(0, colon).toLowerCase(Locale.ROOT)) {
            case "https":
            case "http":
            case "tel":
            case "mailto":
            case "sms":
            case "geo":
            case "whatsapp":
                return true;
            default:
                return false;
        }
    }

    /** A plain file name: no folders, no characters that storage rejects. */
    static String safeFileName(String name) {
        String clean = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        clean = clean.replaceAll("^\\.+", "");
        if (clean.length() > 100) clean = clean.substring(clean.length() - 100);
        return clean.isEmpty() ? "download" : clean;
    }
}
