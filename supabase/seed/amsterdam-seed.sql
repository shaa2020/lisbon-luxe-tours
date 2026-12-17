-- =============================================================================
-- Tuk Tuk 24 AMSTERDAM — starter content
-- Run ONCE on the new Amsterdam database, after the schema exists.
--   Lovable: open the project chat and ask "Run supabase/seed/amsterdam-seed.sql
--            on the database", or paste it into Cloud → Database → SQL editor.
-- Safe guard: it refuses to run on a database that already has bookings
-- (so it can never touch the live Lisbon database).
-- Prices are STARTING SUGGESTIONS — review them in Admin → Tours.
-- =============================================================================
DO $guard$
BEGIN
  IF EXISTS (SELECT 1 FROM public.bookings LIMIT 1) THEN
    RAISE EXCEPTION 'This database already has bookings — Amsterdam seed not applied.';
  END IF;
END
$guard$;

BEGIN;

-- Clear Lisbon starter rows that older migrations insert on a fresh database.
DELETE FROM public.tour_meetup_points;
DELETE FROM public.tour_options;
DELETE FROM public.tours;
DELETE FROM public.meetup_points;
DELETE FROM public.faqs;
DELETE FROM public.custom_tour_components;
DELETE FROM public.destinations;
DELETE FROM public.business_knowledge;
DELETE FROM public.travel_categories WHERE NOT EXISTS (SELECT 1 FROM public.travel_guides g WHERE g.category_id = travel_categories.id);

-- Business settings (edit later in Admin → Settings)
INSERT INTO public.site_settings (id, brand_name) VALUES (true, 'Tuk Tuk 24') ON CONFLICT (id) DO NOTHING;
UPDATE public.site_settings SET
  brand_name = 'Tuk Tuk 24',
  city = 'Amsterdam',
  country = 'Netherlands',
  address_line1 = 'Prins Hendrikkade 1',
  address_line2 = '1012 JD Amsterdam, Netherlands',
  contact_email = NULL,
  contact_phone = NULL,
  whatsapp_phone = NULL,
  footer_legal = NULL,
  google_review_url = NULL,
  hero_image_url = NULL,
  about_image_url = NULL,
  hero_slides = '[]'::jsonb,
  hotel_pickup_fee_cents = 2500,
  custom_tour_title = 'Design Your Private Amsterdam Tour',
  exit_popup_headline = 'Before you go — Amsterdam is better from a tuk-tuk',
  offer_bar_enabled = false,
  promo_banner_enabled = false,
  exit_popup_enabled = false
WHERE id = true;

INSERT INTO public.tours (slug, title, category, category_slug, duration, price_from, tagline, description, highlights, itinerary, included, not_included, featured, published, sort_order, per_person_pricing, seo_title, meta_description, primary_keyword, image_alt)
VALUES ('canal-ring-highlights-tuk-tuk', 'Canal Ring Highlights by Tuk-Tuk', 'Amsterdam Tuk Tuk Tours', 'tuk-tuk', '1 Hour', 45, 'The classic first ride', 'A one-hour private loop through the UNESCO canal ring — Herengracht, Keizersgracht and Prinsengracht — with stops for the Magere Brug, the Golden Bend and the best bridge views, guided by a local driver.', '["Private electric tuk-tuk", "UNESCO canal ring", "Magere Brug (Skinny Bridge)", "Photo stops on the best bridges"]'::jsonb, '[{"time": "00:00", "title": "Start", "detail": "Meet your driver at your meeting point or hotel."}, {"time": "00:15", "title": "Golden Bend", "detail": "The grandest merchant houses on the Herengracht."}, {"time": "00:35", "title": "Magere Brug", "detail": "Amsterdam''s most photographed bridge over the Amstel."}, {"time": "01:00", "title": "End", "detail": "Drop-off where you started."}]'::jsonb, '["Private driver-guide", "Bottled water", "Rain covers & ponchos"]'::jsonb, '["Hotel pick-up (optional add-on)", "Food & drinks", "Gratuities"]'::jsonb, true, true, 10, true, 'Canal Ring Highlights by Tuk-Tuk | Tuk Tuk 24 Amsterdam', 'A one-hour private loop through the UNESCO canal ring — Herengracht, Keizersgracht and Prinsengracht — with stops for the Magere Brug, the Golden Bend and ', 'canal ring highlights by tuk-tuk', 'Canal Ring Highlights by Tuk-Tuk — Tuk Tuk 24 Amsterdam');
INSERT INTO public.tour_options (tour_id, duration_minutes, duration_label, price, badge, is_recommended, is_best_value, sort_order, short_description)
SELECT id, 60, '1 hour', 45, 'most_popular', false, false, 0, NULL FROM public.tours WHERE slug = 'canal-ring-highlights-tuk-tuk';
INSERT INTO public.tours (slug, title, category, category_slug, duration, price_from, tagline, description, highlights, itinerary, included, not_included, featured, published, sort_order, per_person_pricing, seo_title, meta_description, primary_keyword, image_alt)
VALUES ('jordaan-and-canals-tuk-tuk', 'Jordaan & Canals Tuk-Tuk Tour', 'Amsterdam Tuk Tuk Tours', 'tuk-tuk', '2 Hours', 79, 'Hidden courtyards & little canals', 'Two hours through the Jordaan and the western canals: the Westerkerk and Anne Frank House, the Bloemgracht and Brouwersgracht, hidden hofjes and the Nine Streets — at your own pace with a local driver.', '["Jordaan''s prettiest canals", "Westerkerk & Anne Frank House area", "A hidden hofje courtyard", "The Nine Streets"]'::jsonb, '[{"time": "00:00", "title": "Start", "detail": "Meet your driver."}, {"time": "00:20", "title": "Westerkerk", "detail": "Tallest church tower in the old centre, beside the Anne Frank House."}, {"time": "00:45", "title": "Bloemgracht & Egelantiersgracht", "detail": "The Jordaan''s quietest, most photogenic canals."}, {"time": "01:15", "title": "Hofje stop", "detail": "A short walk into a hidden almshouse courtyard."}, {"time": "01:40", "title": "The Nine Streets", "detail": "Boutiques and cafés between the main canals."}, {"time": "02:00", "title": "End", "detail": "Drop-off where you started."}]'::jsonb, '["Private driver-guide", "Bottled water", "Rain covers & ponchos"]'::jsonb, '["Museum tickets", "Food & drinks", "Gratuities"]'::jsonb, true, true, 20, true, 'Jordaan & Canals Tuk-Tuk Tour | Tuk Tuk 24 Amsterdam', 'Two hours through the Jordaan and the western canals: the Westerkerk and Anne Frank House, the Bloemgracht and Brouwersgracht, hidden hofjes and the Nine S', 'jordaan & canals tuk-tuk tour', 'Jordaan & Canals Tuk-Tuk Tour — Tuk Tuk 24 Amsterdam');
INSERT INTO public.tour_options (tour_id, duration_minutes, duration_label, price, badge, is_recommended, is_best_value, sort_order, short_description)
SELECT id, 120, '2 hours', 79, 'recommended', true, false, 0, NULL FROM public.tours WHERE slug = 'jordaan-and-canals-tuk-tuk';
INSERT INTO public.tours (slug, title, category, category_slug, duration, price_from, tagline, description, highlights, itinerary, included, not_included, featured, published, sort_order, per_person_pricing, seo_title, meta_description, primary_keyword, image_alt)
VALUES ('grand-amsterdam-tuk-tuk', 'Grand Amsterdam Tuk-Tuk Tour', 'Amsterdam Tuk Tuk Tours', 'tuk-tuk', '3 Hours', 109, 'Canals, Jordaan, museums & De Pijp', 'The complete city in three hours: the canal ring, the Jordaan, Museumplein and the Rijksmuseum, De Pijp, the Amstel and the eastern docklands, with coffee and photo stops wherever you like.', '["Canal ring & Jordaan", "Museumplein & Rijksmuseum", "De Pijp & the Amstel", "Eastern docklands & the IJ"]'::jsonb, '[{"time": "00:00", "title": "Start", "detail": "Meet your driver."}, {"time": "00:30", "title": "Jordaan", "detail": "Small canals and hidden courtyards."}, {"time": "01:10", "title": "Museum Quarter", "detail": "Rijksmuseum, Van Gogh Museum and Vondelpark."}, {"time": "01:50", "title": "De Pijp & Amstel", "detail": "Albert Cuyp market and the Magere Brug."}, {"time": "02:30", "title": "Docklands", "detail": "Modern architecture on the IJ waterfront."}, {"time": "03:00", "title": "End", "detail": "Drop-off where you started."}]'::jsonb, '["Private driver-guide", "Bottled water", "Coffee stop", "Rain covers & ponchos"]'::jsonb, '["Museum tickets", "Meals", "Gratuities"]'::jsonb, true, true, 30, true, 'Grand Amsterdam Tuk-Tuk Tour | Tuk Tuk 24 Amsterdam', 'The complete city in three hours: the canal ring, the Jordaan, Museumplein and the Rijksmuseum, De Pijp, the Amstel and the eastern docklands, with coffee ', 'grand amsterdam tuk-tuk tour', 'Grand Amsterdam Tuk-Tuk Tour — Tuk Tuk 24 Amsterdam');
INSERT INTO public.tour_options (tour_id, duration_minutes, duration_label, price, badge, is_recommended, is_best_value, sort_order, short_description)
SELECT id, 180, '3 hours', 109, 'best_value', false, true, 0, NULL FROM public.tours WHERE slug = 'grand-amsterdam-tuk-tuk';
INSERT INTO public.tours (slug, title, category, category_slug, duration, price_from, tagline, description, highlights, itinerary, included, not_included, featured, published, sort_order, per_person_pricing, seo_title, meta_description, primary_keyword, image_alt)
VALUES ('museum-quarter-vondelpark-tuk-tuk', 'Museum Quarter & Vondelpark', 'Museum Quarter Tours', 'museum', '2 Hours', 79, 'Rijksmuseum, Van Gogh & the Golden Bend', 'A private ride around Museumplein, the edge of Vondelpark and the Golden Bend — or a door-to-door drop at your timed museum entry with a pick-up afterwards.', '["Rijksmuseum & Van Gogh Museum", "Museumplein", "Vondelpark", "Drop-off for your museum slot"]'::jsonb, '[{"time": "00:00", "title": "Start", "detail": "Meet your driver."}, {"time": "00:30", "title": "Museumplein", "detail": "Rijksmuseum, Van Gogh Museum and the Stedelijk."}, {"time": "01:15", "title": "Vondelpark", "detail": "Amsterdam''s favourite park."}, {"time": "02:00", "title": "End", "detail": "Drop-off at your museum or where you started."}]'::jsonb, '["Private driver-guide", "Bottled water"]'::jsonb, '["Museum tickets", "Gratuities"]'::jsonb, false, true, 40, true, 'Museum Quarter & Vondelpark | Tuk Tuk 24 Amsterdam', 'A private ride around Museumplein, the edge of Vondelpark and the Golden Bend — or a door-to-door drop at your timed museum entry with a pick-up afterwards', 'museum quarter & vondelpark', 'Museum Quarter & Vondelpark — Tuk Tuk 24 Amsterdam');
INSERT INTO public.tour_options (tour_id, duration_minutes, duration_label, price, badge, is_recommended, is_best_value, sort_order, short_description)
SELECT id, 120, '2 hours', 79, 'none', false, false, 0, NULL FROM public.tours WHERE slug = 'museum-quarter-vondelpark-tuk-tuk';
INSERT INTO public.tours (slug, title, category, category_slug, duration, price_from, tagline, description, highlights, itinerary, included, not_included, featured, published, sort_order, per_person_pricing, seo_title, meta_description, primary_keyword, image_alt)
VALUES ('amsterdam-golden-hour-tuk-tuk', 'Golden Hour Canal Ride', 'Sunset Tours', 'sunset', '90 Minutes', 65, 'The canals as the lights come on', 'Ninety minutes along the canals as the sun drops and the bridges light up — the Amstel, the Magere Brug and the Jordaan at their most beautiful.', '["Golden-hour light on the canals", "Illuminated bridges", "Magere Brug at dusk", "Private — your group only"]'::jsonb, '[{"time": "00:00", "title": "Start", "detail": "Meet your driver about an hour before sunset."}, {"time": "00:40", "title": "Amstel & Magere Brug", "detail": "Watch the bridge lights come on."}, {"time": "01:30", "title": "End", "detail": "Drop-off where you started."}]'::jsonb, '["Private driver-guide", "Bottled water", "Blankets in cool months"]'::jsonb, '["Drinks", "Gratuities"]'::jsonb, false, true, 50, true, 'Golden Hour Canal Ride | Tuk Tuk 24 Amsterdam', 'Ninety minutes along the canals as the sun drops and the bridges light up — the Amstel, the Magere Brug and the Jordaan at their most beautiful.', 'golden hour canal ride', 'Golden Hour Canal Ride — Tuk Tuk 24 Amsterdam');
INSERT INTO public.tour_options (tour_id, duration_minutes, duration_label, price, badge, is_recommended, is_best_value, sort_order, short_description)
SELECT id, 90, '90 minutes', 65, 'none', false, false, 0, NULL FROM public.tours WHERE slug = 'amsterdam-golden-hour-tuk-tuk';
INSERT INTO public.tours (slug, title, category, category_slug, duration, price_from, tagline, description, highlights, itinerary, included, not_included, featured, published, sort_order, per_person_pricing, seo_title, meta_description, primary_keyword, image_alt)
VALUES ('zaanse-schans-windmills-private', 'Zaanse Schans Windmills Private Trip', 'Windmills & Countryside', 'countryside', '4 Hours', 95, 'Windmills, clogs & cheese', 'A private half-day trip to the working windmills of Zaanse Schans — clog workshop, cheese farm and green wooden Zaan houses — in a comfortable vehicle with hotel pick-up, timed to avoid the coach crowds.', '["Working windmills on the Zaan", "Clog workshop", "Cheese farm tasting", "Hotel pick-up included"]'::jsonb, '[{"time": "00:00", "title": "Hotel pick-up", "detail": "Your driver collects you in central Amsterdam."}, {"time": "00:30", "title": "Zaanse Schans", "detail": "Windmills, clog workshop and cheese farm."}, {"time": "03:30", "title": "Return", "detail": "Drive back to Amsterdam."}, {"time": "04:00", "title": "End", "detail": "Drop-off at your hotel."}]'::jsonb, '["Private vehicle & driver", "Hotel pick-up & drop-off", "Bottled water"]'::jsonb, '["Windmill & museum entry", "Lunch", "Gratuities"]'::jsonb, true, true, 60, true, 'Zaanse Schans Windmills Private Trip | Tuk Tuk 24 Amsterdam', 'A private half-day trip to the working windmills of Zaanse Schans — clog workshop, cheese farm and green wooden Zaan houses — in a comfortable vehicle with', 'zaanse schans windmills private trip', 'Zaanse Schans Windmills Private Trip — Tuk Tuk 24 Amsterdam');
INSERT INTO public.tour_options (tour_id, duration_minutes, duration_label, price, badge, is_recommended, is_best_value, sort_order, short_description)
SELECT id, 240, 'Half day', 95, 'none', false, false, 0, NULL FROM public.tours WHERE slug = 'zaanse-schans-windmills-private';
INSERT INTO public.tours (slug, title, category, category_slug, duration, price_from, tagline, description, highlights, itinerary, included, not_included, featured, published, sort_order, per_person_pricing, seo_title, meta_description, primary_keyword, image_alt)
VALUES ('windmills-volendam-marken-day', 'Windmills, Volendam & Marken Day Trip', 'Windmills & Countryside', 'countryside', 'Full Day', 159, 'The Dutch countryside in one day', 'A full private day north of Amsterdam: the windmills of Zaanse Schans, the fishing harbour of Volendam, the wooden houses of Marken and the polders of Waterland, with lunch by the water.', '["Zaanse Schans windmills", "Volendam harbour", "Marken island", "Waterland polders"]'::jsonb, '[{"time": "00:00", "title": "Hotel pick-up", "detail": "Central Amsterdam."}, {"time": "00:30", "title": "Zaanse Schans", "detail": "Windmills, clogs and cheese."}, {"time": "03:00", "title": "Volendam", "detail": "Harbour walk and lunch."}, {"time": "05:00", "title": "Marken", "detail": "Wooden houses and the lighthouse."}, {"time": "07:00", "title": "End", "detail": "Drop-off at your hotel."}]'::jsonb, '["Private vehicle & driver", "Hotel pick-up & drop-off", "Bottled water"]'::jsonb, '["Entry tickets", "Lunch", "Gratuities"]'::jsonb, false, true, 70, true, 'Windmills, Volendam & Marken Day Trip | Tuk Tuk 24 Amsterdam', 'A full private day north of Amsterdam: the windmills of Zaanse Schans, the fishing harbour of Volendam, the wooden houses of Marken and the polders of Wate', 'windmills, volendam & marken day trip', 'Windmills, Volendam & Marken Day Trip — Tuk Tuk 24 Amsterdam');
INSERT INTO public.tour_options (tour_id, duration_minutes, duration_label, price, badge, is_recommended, is_best_value, sort_order, short_description)
SELECT id, 420, 'Full day', 159, 'none', false, false, 0, NULL FROM public.tours WHERE slug = 'windmills-volendam-marken-day';
INSERT INTO public.tours (slug, title, category, category_slug, duration, price_from, tagline, description, highlights, itinerary, included, not_included, featured, published, sort_order, per_person_pricing, seo_title, meta_description, primary_keyword, image_alt)
VALUES ('keukenhof-tulip-fields-private', 'Keukenhof & Tulip Fields Private Trip', 'Tulip Season Tours', 'keukenhof', '5 Hours', 139, 'Spring only — mid-March to mid-May', 'A private trip to Keukenhof gardens and the striped bulb fields around Lisse in tulip season, with hotel pick-up timed to your Keukenhof entry slot.', '["Keukenhof gardens", "Bulb fields around Lisse", "Flower-route photo stops", "Hotel pick-up included"]'::jsonb, '[{"time": "00:00", "title": "Hotel pick-up", "detail": "Timed to your Keukenhof ticket."}, {"time": "00:45", "title": "Keukenhof", "detail": "Free time in the gardens."}, {"time": "03:30", "title": "Bulb fields", "detail": "Back roads through the flower fields."}, {"time": "05:00", "title": "End", "detail": "Drop-off at your hotel."}]'::jsonb, '["Private vehicle & driver", "Hotel pick-up & drop-off", "Bottled water"]'::jsonb, '["Keukenhof tickets (book online)", "Lunch", "Gratuities"]'::jsonb, false, true, 80, true, 'Keukenhof & Tulip Fields Private Trip | Tuk Tuk 24 Amsterdam', 'A private trip to Keukenhof gardens and the striped bulb fields around Lisse in tulip season, with hotel pick-up timed to your Keukenhof entry slot.', 'keukenhof & tulip fields private trip', 'Keukenhof & Tulip Fields Private Trip — Tuk Tuk 24 Amsterdam');
INSERT INTO public.tour_options (tour_id, duration_minutes, duration_label, price, badge, is_recommended, is_best_value, sort_order, short_description)
SELECT id, 300, '5 hours', 139, 'none', false, false, 0, NULL FROM public.tours WHERE slug = 'keukenhof-tulip-fields-private';
INSERT INTO public.tours (slug, title, category, category_slug, duration, price_from, tagline, description, highlights, itinerary, included, not_included, featured, published, sort_order, per_person_pricing, seo_title, meta_description, primary_keyword, image_alt)
VALUES ('amsterdam-cruise-shore-excursion', 'Cruise Port Shore Excursion', 'Amsterdam Tuk Tuk Tours', 'tuk-tuk', '3 Hours', 109, 'From the terminal and back in time', 'Private tuk-tuk shore excursion from Passenger Terminal Amsterdam: the canal ring, the Jordaan and the Museum Quarter, planned backwards from your all-aboard time.', '["Pick-up at the cruise terminal", "Canal ring & Jordaan", "Museum Quarter", "Back before all-aboard"]'::jsonb, '[{"time": "00:00", "title": "Terminal pick-up", "detail": "Passenger Terminal Amsterdam."}, {"time": "00:20", "title": "Canal ring", "detail": "Herengracht and the Golden Bend."}, {"time": "01:20", "title": "Jordaan", "detail": "Small canals and courtyards."}, {"time": "02:10", "title": "Museum Quarter", "detail": "Rijksmuseum and Museumplein."}, {"time": "03:00", "title": "End", "detail": "Back at the terminal."}]'::jsonb, '["Private driver-guide", "Terminal pick-up & drop-off", "Bottled water"]'::jsonb, '["Museum tickets", "Gratuities"]'::jsonb, false, true, 90, true, 'Cruise Port Shore Excursion | Tuk Tuk 24 Amsterdam', 'Private tuk-tuk shore excursion from Passenger Terminal Amsterdam: the canal ring, the Jordaan and the Museum Quarter, planned backwards from your all-aboa', 'cruise port shore excursion', 'Cruise Port Shore Excursion — Tuk Tuk 24 Amsterdam');
INSERT INTO public.tour_options (tour_id, duration_minutes, duration_label, price, badge, is_recommended, is_best_value, sort_order, short_description)
SELECT id, 120, '2 hours', 79, 'none', false, false, 0, NULL FROM public.tours WHERE slug = 'amsterdam-cruise-shore-excursion';
INSERT INTO public.tour_options (tour_id, duration_minutes, duration_label, price, badge, is_recommended, is_best_value, sort_order, short_description)
SELECT id, 180, '3 hours', 109, 'recommended', true, false, 1, NULL FROM public.tours WHERE slug = 'amsterdam-cruise-shore-excursion';
INSERT INTO public.tours (slug, title, category, category_slug, duration, price_from, tagline, description, highlights, itinerary, included, not_included, featured, published, sort_order, per_person_pricing, seo_title, meta_description, primary_keyword, image_alt)
VALUES ('schiphol-airport-transfer', 'Schiphol Airport Private Transfer', 'Airport Transfers', 'airport', '30–45 Minutes', 89, 'Door to door, per vehicle', 'Private transfer between Schiphol Airport and your hotel in central Amsterdam. Your driver meets you in Arrivals with a name sign and helps with your luggage.', '["Meet & greet in Arrivals", "Flight tracking", "Luggage help", "Fixed price per vehicle"]'::jsonb, '[{"time": "—", "title": "Arrivals meet", "detail": "Driver waits with a name sign."}, {"time": "—", "title": "Transfer", "detail": "Direct to your hotel."}]'::jsonb, '["Private vehicle & driver", "Up to 6 passengers", "Flight tracking"]'::jsonb, '["Gratuities"]'::jsonb, false, true, 100, false, 'Schiphol Airport Private Transfer | Tuk Tuk 24 Amsterdam', 'Private transfer between Schiphol Airport and your hotel in central Amsterdam. Your driver meets you in Arrivals with a name sign and helps with your lugga', 'schiphol airport private transfer', 'Schiphol Airport Private Transfer — Tuk Tuk 24 Amsterdam');

-- Included meeting points (check each spot is a legal stopping place for your vehicles)
INSERT INTO public.meetup_points (name, address, instructions, latitude, longitude, map_url, sort_order, active) VALUES
  ('Westerkerk (Anne Frank House)', 'Prinsengracht 279, 1016 GW Amsterdam', 'In front of the Westerkerk church on the Prinsengracht side. Your driver waits by the church tower.', 52.3746, 4.8840, 'https://maps.google.com/?q=Westerkerk+Amsterdam', 1, true),
  ('Rijksmuseum', 'Museumstraat 1, 1071 XX Amsterdam', 'Museumplein side of the Rijksmuseum, near the I amsterdam area. Your driver will message you on WhatsApp on arrival.', 52.3600, 4.8852, 'https://maps.google.com/?q=Rijksmuseum+Amsterdam', 2, true),
  ('Passenger Terminal Amsterdam', 'Piet Heinkade 27, 1019 BR Amsterdam', 'Outside the main terminal exit. For cruise passengers and guests staying near Centraal Station.', 52.3770, 4.9100, 'https://maps.google.com/?q=Passenger+Terminal+Amsterdam', 3, true);

INSERT INTO public.tour_meetup_points (tour_id, meetup_point_id, sort_order)
SELECT t.id, m.id, m.sort_order FROM public.tours t CROSS JOIN public.meetup_points m
WHERE t.category_slug IN ('tuk-tuk','museum','sunset');

INSERT INTO public.faqs (question, answer, sort_order, active) VALUES
  ('How do I book a tuk-tuk tour in Amsterdam?', 'Book directly on any tour page, with the Build Your Tour designer, or on WhatsApp. You get an instant confirmation by email.', 10, true),
  ('Are your tuk-tuks electric?', 'Yes — our tuk-tuks are 100% electric, quiet and emission-free, which suits Amsterdam''s canals and zero-emission zones.', 20, true),
  ('How many people fit in one tuk-tuk?', 'Up to 6 guests per tuk-tuk. Larger groups travel in a small convoy, and day trips out of the city use a comfortable van.', 30, true),
  ('Do you offer hotel pick-up?', 'Yes. Hotel or apartment pick-up in central Amsterdam can be added at checkout. Day trips to Zaanse Schans, Volendam and Keukenhof include hotel pick-up.', 40, true),
  ('What is your cancellation policy?', 'Free cancellation up to 24 hours before the tour — you get a full refund. Cancellations made less than 24 hours before the tour are non-refundable. If you reschedule and later cancel, refund eligibility is calculated from the original booked date and time.', 50, true),
  ('Do you operate in the rain?', 'Yes — Amsterdam rain is part of the charm. Our tuk-tuks have a roof and rain covers and we carry ponchos. In storms we offer to reschedule or refund.', 60, true),
  ('Are the tours private?', 'Every tour is 100% private — only your group, your driver and your route. We never mix parties.', 70, true),
  ('Which languages do your drivers speak?', 'All our drivers guide in English, and most also speak Dutch. Ask us about German or Spanish when you book.', 80, true),
  ('Are museum and attraction tickets included?', 'No. Museum, windmill and Keukenhof tickets are bought separately, usually online with a timed slot. We plan your tour around your entry time.', 90, true),
  ('Can you pick us up from the cruise terminal?', 'Yes. We meet you outside Passenger Terminal Amsterdam and always bring you back before all-aboard.', 100, true);

INSERT INTO public.custom_tour_components (category, name, description, price_cents, sort_order) VALUES
  ('vehicle', 'Electric Tuk-Tuk (up to 6)', 'Open-air, quiet ride along the canals', 0, 1),
  ('vehicle', 'Private Van (up to 8)', 'Comfortable vehicle for day trips', 12000, 2),
  ('duration', '2 Hours', 'City highlights', 8000, 1),
  ('duration', '4 Hours', 'Half-day exploration', 15000, 2),
  ('duration', 'Full Day (8h)', 'City plus countryside', 30000, 3),
  ('destination', 'Canal Ring & Golden Bend', 'UNESCO canals and merchant houses', 0, 1),
  ('destination', 'Jordaan', 'Small canals and hidden courtyards', 0, 2),
  ('destination', 'Museum Quarter', 'Rijksmuseum, Van Gogh, Vondelpark', 1500, 3),
  ('destination', 'Zaanse Schans', 'Windmills, clogs and cheese', 5000, 4),
  ('destination', 'Volendam & Marken', 'Fishing villages on the old Zuiderzee', 5000, 5),
  ('addon', 'Professional Photographer', '1 hour of photos at the best spots', 9000, 1),
  ('addon', 'Dutch Cheese Tasting', 'Local cheeses with a drink', 3500, 2),
  ('addon', 'Child Seat', 'Per child', 500, 3),
  ('addon', 'Hotel Pick-up & Drop-off', 'Door-to-door service', 2500, 4);

INSERT INTO public.travel_categories (slug, name, description, sort_order) VALUES
  ('plan-your-trip', 'Plan Your Trip', 'Itineraries, timing and practical planning for an Amsterdam visit.', 1),
  ('things-to-do', 'Things to Do', 'Neighbourhood guides, canals and the best of Amsterdam by day and night.', 2),
  ('travelers', 'Travelers', 'Advice for families, couples, seniors, groups and first-time visitors.', 3),
  ('day-trips', 'Day Trips', 'Zaanse Schans, Volendam, Marken, Keukenhof and other trips within reach of Amsterdam.', 4),
  ('transport-practical', 'Transport & Practical', 'Getting around Amsterdam, Schiphol, bikes, trams and accessibility.', 5),
  ('travel-tips', 'Travel Tips', 'Local know-how that makes an Amsterdam trip easier.', 6)
ON CONFLICT (slug) DO UPDATE SET name = excluded.name, description = excluded.description;

INSERT INTO public.destinations (slug, name, heading, intro, body_sections, faqs, related_tour_slugs, published, sort_order) VALUES ('jordaan', 'Jordaan', 'Jordaan Tuk Tuk Tours', 'The Jordaan is Amsterdam''s most photogenic neighbourhood: small canals, 17th-century gables, hidden almshouse courtyards and Saturday markets.', '[{"heading": "What to see", "body": "The Bloemgracht, Egelantiersgracht and Brouwersgracht, the Westerkerk, the Anne Frank House, the Noordermarkt and hidden hofjes."}, {"heading": "How long to allow", "body": "One to two hours by tuk-tuk, with short walks into the courtyards."}]'::jsonb, '[]'::jsonb, ARRAY['jordaan-and-canals-tuk-tuk','grand-amsterdam-tuk-tuk']::text[], true, 1);
INSERT INTO public.destinations (slug, name, heading, intro, body_sections, faqs, related_tour_slugs, published, sort_order) VALUES ('canal-ring', 'Canal Ring', 'Canal Ring Tuk Tuk Tours', 'The UNESCO-listed canal ring — Herengracht, Keizersgracht and Prinsengracht — was laid out in the 1600s and is still lined with merchant houses.', '[{"heading": "What to see", "body": "The Golden Bend, the Magere Brug, the Nine Streets and the bridges where seven arches line up in a row."}, {"heading": "How long to allow", "body": "An hour covers the highlights; two hours adds the Jordaan."}]'::jsonb, '[]'::jsonb, ARRAY['canal-ring-highlights-tuk-tuk','grand-amsterdam-tuk-tuk']::text[], true, 2);
INSERT INTO public.destinations (slug, name, heading, intro, body_sections, faqs, related_tour_slugs, published, sort_order) VALUES ('museum-quarter', 'Museum Quarter', 'Museum Quarter Tuk Tuk Tours', 'Museumplein brings the Rijksmuseum, the Van Gogh Museum and the Stedelijk together, next to Vondelpark.', '[{"heading": "What to see", "body": "The Rijksmuseum passage, Museumplein, Vondelpark and the mansions of the Golden Bend."}, {"heading": "Tickets", "body": "Museum tickets are timed and sold by the museums; we plan the ride around your slot."}]'::jsonb, '[]'::jsonb, ARRAY['museum-quarter-vondelpark-tuk-tuk']::text[], true, 3);
INSERT INTO public.destinations (slug, name, heading, intro, body_sections, faqs, related_tour_slugs, published, sort_order) VALUES ('zaanse-schans', 'Zaanse Schans', 'Zaanse Schans Private Tours', 'Working windmills, a clog workshop and wooden Zaan houses twenty minutes north of Amsterdam.', '[{"heading": "What to see", "body": "Windmills you can enter, the clog workshop, the cheese farm and the Zaans Museum."}, {"heading": "How long to allow", "body": "Half a day, or a full day with Volendam and Marken."}]'::jsonb, '[]'::jsonb, ARRAY['zaanse-schans-windmills-private','windmills-volendam-marken-day']::text[], true, 4);
INSERT INTO public.business_knowledge (label, category, content, sort_order, active) VALUES
  ('Tour hours', 'hours', 'Tours can start any time between 09:00 and 19:00, every day. Sunset rides start about an hour before sunset.', 10, true),
  ('Meeting points', 'pickup', 'Included meeting points: Westerkerk (Prinsengracht 279), Rijksmuseum (Museumstraat 1) and Passenger Terminal Amsterdam (Piet Heinkade 27). Hotel pick-up in central Amsterdam is an optional extra.', 20, true),
  ('Vehicles', 'fleet', 'Electric tuk-tuks carry up to 6 guests. Day trips outside the city use a private van.', 30, true),
  ('Weather', 'policy', 'Tours run in light rain with roof, rain covers and ponchos. In storms we reschedule or refund.', 40, true),
  ('Tickets', 'policy', 'Museum, windmill and Keukenhof tickets are never included and must be booked by the guest; we plan the tour around the entry time.', 50, true),
  ('Car-free streets', 'operations', 'Some streets in the medieval centre and the Red Light District are closed to motor vehicles; drivers drop guests for short walks there.', 60, true);

-- Message templates seeded by older migrations: swap the city name.
UPDATE public.email_templates SET
  subject = replace(replace(subject, 'Lisbon', 'Amsterdam'), 'Lisboa', 'Amsterdam'),
  heading = replace(replace(heading, 'Lisbon', 'Amsterdam'), 'Lisboa', 'Amsterdam'),
  intro   = replace(replace(intro,   'Lisbon', 'Amsterdam'), 'Lisboa', 'Amsterdam'),
  outro   = replace(replace(outro,   'Lisbon', 'Amsterdam'), 'Lisboa', 'Amsterdam'),
  cta_url = replace(cta_url, 'tuktuk24lisbon.com', 'tuktuk24amsterdam.com');
UPDATE public.guest_message_templates SET
  body = replace(replace(replace(body, 'Lisbon traffic', 'Amsterdam traffic'), 'Lisboa', 'Amesterdão'), 'Lisbon', 'Amsterdam');

COMMIT;
