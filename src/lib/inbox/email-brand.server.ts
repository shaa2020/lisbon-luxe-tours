/** Fills the branded email with the contact details from Setup. Server only. */
import { brandedEmail, splitSmall, type EmailBrand } from "./email-html";

export async function brandHtml(text: string, automatic?: boolean): Promise<string> {
  let brand: EmailBrand = {
    phone: "+351 922 024 690",
    whatsapp: "+351922024690",
    instagram: "https://www.instagram.com/tuktuk24lisbon",
    address: "Lisbon, Portugal",
  };
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("contact_phone, whatsapp_phone, instagram_url, address_line1, address_line2")
      .eq("id", true)
      .maybeSingle();
    if (data)
      brand = {
        phone: data.contact_phone || brand.phone,
        whatsapp: data.whatsapp_phone || brand.whatsapp,
        instagram: data.instagram_url?.startsWith("https://")
          ? data.instagram_url.split("?")[0]!
          : null,
        address:
          [data.address_line1, data.address_line2].filter(Boolean).join(", ") || brand.address,
      };
  } catch (e) {
    // The email matters more than its footer.
    console.error("[inbox] contact details not loaded", e);
  }
  return brandedEmail(...splitSmall(text, automatic), brand);
}
