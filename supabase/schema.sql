-- =====================================================================
-- TukTuk24 — complete database structure for your own Supabase project
-- Contains: 70 tables, columns, defaults, keys, relationships, indexes,
-- functions, triggers, views, security rules (RLS) and permissions.
-- Contains NO customer data, NO passwords and NO secret keys.
--
-- HOW TO USE: Supabase dashboard -> SQL Editor -> New query ->
-- paste this whole file -> Run. Run it on a NEW, EMPTY project only.
--
-- Not included (set up separately later): the "media" storage bucket,
-- scheduled jobs (daily booking email), the email queue, and secrets.
-- =====================================================================
-- TukTuk24 schema (public) generated 2026-12-02
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE SCHEMA IF NOT EXISTS private; CREATE SCHEMA IF NOT EXISTS authz;
DO $$ BEGIN CREATE TYPE public.app_role AS ENUM ('admin', 'owner', 'manager', 'staff'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  actor uuid,
  actor_email text,
  entity text NOT NULL,
  entity_id uuid,
  action text NOT NULL,
  summary text,
  before_value jsonb,
  after_value jsonb,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.ai_generation_log (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid,
  topic text NOT NULL,
  primary_keyword text,
  word_count integer,
  post_id uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.api_keys (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  key_prefix text NOT NULL,
  key_hash text NOT NULL,
  scopes text[] DEFAULT '{}'::text[] NOT NULL,
  active boolean DEFAULT true NOT NULL,
  created_by uuid,
  last_used_at timestamp with time zone,
  revoked_at timestamp with time zone,
  expires_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.api_request_logs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  api_key_id uuid,
  key_prefix text,
  method text NOT NULL,
  path text NOT NULL,
  status integer NOT NULL,
  ip text,
  user_agent text,
  error text,
  duration_ms integer,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.blog_posts (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  slug text NOT NULL,
  title text NOT NULL,
  excerpt text DEFAULT ''::text NOT NULL,
  image_url text,
  category text DEFAULT 'Journal'::text NOT NULL,
  read_time text DEFAULT '5 min read'::text NOT NULL,
  content jsonb DEFAULT '[]'::jsonb NOT NULL,
  comments integer DEFAULT 0 NOT NULL,
  shares integer DEFAULT 0 NOT NULL,
  published boolean DEFAULT true NOT NULL,
  published_at timestamp with time zone DEFAULT now() NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  seo_title text,
  meta_description text,
  primary_keyword text,
  secondary_keywords text[],
  canonical_url text,
  og_image_url text,
  image_alt text,
  noindex boolean DEFAULT false NOT NULL,
  author_name text,
  tags text[],
  last_verified_at timestamp with time zone
);
CREATE TABLE IF NOT EXISTS public.booking_events (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  booking_id uuid NOT NULL,
  kind text NOT NULL,
  summary text NOT NULL,
  detail jsonb,
  actor uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.booking_modifications (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  booking_id uuid NOT NULL,
  change_type text NOT NULL,
  old_value jsonb DEFAULT '{}'::jsonb NOT NULL,
  new_value jsonb DEFAULT '{}'::jsonb NOT NULL,
  difference_cents integer DEFAULT 0 NOT NULL,
  stripe_session_id text,
  payment_status text DEFAULT 'pending'::text NOT NULL,
  status text DEFAULT 'requested'::text NOT NULL,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.booking_payments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  booking_id uuid NOT NULL,
  amount_cents integer NOT NULL,
  direction text DEFAULT 'payment'::text NOT NULL,
  method text DEFAULT 'manual'::text NOT NULL,
  reference text,
  order_id uuid,
  notes text,
  paid_at timestamp with time zone DEFAULT now() NOT NULL,
  created_by uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  guide_id uuid,
  commission_rate_percent numeric,
  commission_cents integer,
  collected_by text,
  settlement_kind text DEFAULT 'manual'::text NOT NULL
);
CREATE TABLE IF NOT EXISTS public.bookings (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  tour_slug text,
  tour_title text,
  customer_name text NOT NULL,
  email text NOT NULL,
  phone text,
  travel_date date,
  guests integer DEFAULT 1 NOT NULL,
  notes text,
  total_estimate integer,
  status text DEFAULT 'new'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  payment_status text DEFAULT 'unpaid'::text NOT NULL,
  amount_total integer,
  custom_selections jsonb,
  travel_time text,
  discount_code text,
  discount_cents integer DEFAULT 0 NOT NULL,
  source text DEFAULT 'website'::text NOT NULL,
  refund_cents integer DEFAULT 0 NOT NULL,
  cancel_reason text,
  internal_notes text,
  auto_emails_opt_out boolean DEFAULT false NOT NULL,
  reminder_sent_at timestamp with time zone,
  review_request_sent_at timestamp with time zone,
  payment_request_cents integer,
  tour_option_id uuid,
  option_label text,
  option_duration_label text,
  option_duration_minutes integer,
  option_base_price_cents integer,
  option_sale_price_cents integer,
  option_price_cents integer,
  pickup_type text,
  meetup_point_id uuid,
  meetup_point_name text,
  meetup_point_address text,
  meetup_point_instructions text,
  pickup_place_name text,
  pickup_address text,
  pickup_latitude double precision,
  pickup_longitude double precision,
  pickup_place_id text,
  pickup_fee_cents integer DEFAULT 0 NOT NULL,
  pickup_instructions text,
  booking_reference text,
  tour_status text DEFAULT 'upcoming'::text NOT NULL,
  guide_id uuid,
  vehicle_id uuid,
  idempotency_key text,
  guest_token text DEFAULT encode(extensions.gen_random_bytes(24), 'hex'::text),
  tip_cents integer DEFAULT 0 NOT NULL
);
CREATE TABLE IF NOT EXISTS public.business_knowledge (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  label text NOT NULL,
  content text NOT NULL,
  category text DEFAULT 'general'::text NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  active boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.commission_rate_history (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  percent numeric NOT NULL,
  effective_from timestamp with time zone DEFAULT now() NOT NULL,
  actor uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.contact_messages (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  email text NOT NULL,
  subject text,
  message text NOT NULL,
  status text DEFAULT 'new'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.content_translations (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  table_name text NOT NULL,
  record_id uuid NOT NULL,
  field text NOT NULL,
  locale text NOT NULL,
  value text NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.conversation_messages (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  conversation_id uuid NOT NULL,
  sender text DEFAULT 'customer'::text NOT NULL,
  body text,
  message_type text DEFAULT 'text'::text NOT NULL,
  language text,
  external_id text,
  sent_at timestamp with time zone DEFAULT now() NOT NULL,
  metadata jsonb,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  customer_id uuid,
  phone text NOT NULL,
  display_name text,
  channel text DEFAULT 'whatsapp'::text NOT NULL,
  language text DEFAULT 'en'::text NOT NULL,
  handled_by text DEFAULT 'ai'::text NOT NULL,
  status text DEFAULT 'open'::text NOT NULL,
  source text DEFAULT 'whatsapp_ai'::text NOT NULL,
  external_id text,
  last_message_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.cruise_arrivals (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  ship_name text NOT NULL,
  cruise_line text,
  passengers integer,
  arrival_date date NOT NULL,
  arrival_time text,
  departure_date date,
  departure_time text,
  terminal text,
  notes text,
  source text DEFAULT 'manual'::text NOT NULL,
  synced_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.custom_tour_components (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  category text NOT NULL,
  name text NOT NULL,
  description text,
  price_cents integer DEFAULT 0 NOT NULL,
  image_url text,
  sort_order integer DEFAULT 0 NOT NULL,
  active boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  extra_per_guest_cents integer DEFAULT 0 NOT NULL
);
CREATE TABLE IF NOT EXISTS public.destinations (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  slug text NOT NULL,
  name text NOT NULL,
  heading text,
  intro text,
  body_sections jsonb DEFAULT '[]'::jsonb NOT NULL,
  faqs jsonb DEFAULT '[]'::jsonb NOT NULL,
  related_tour_slugs text[] DEFAULT '{}'::text[] NOT NULL,
  image_url text,
  image_alt text,
  seo_title text,
  meta_description text,
  primary_keyword text,
  secondary_keywords text[],
  canonical_url text,
  og_image_url text,
  noindex boolean DEFAULT false NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  published boolean DEFAULT false NOT NULL,
  last_verified_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.discount_codes (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  code text NOT NULL,
  description text,
  discount_type text DEFAULT 'percent'::text NOT NULL,
  value integer DEFAULT 10 NOT NULL,
  min_guests integer DEFAULT 1 NOT NULL,
  max_uses integer,
  used_count integer DEFAULT 0 NOT NULL,
  starts_at timestamp with time zone,
  expires_at timestamp with time zone,
  active boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.discount_redemptions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  code_id uuid NOT NULL,
  booking_id uuid,
  code text NOT NULL,
  amount_cents integer DEFAULT 0 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.email_send_log (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  message_id text,
  template_name text NOT NULL,
  recipient_email text NOT NULL,
  status text NOT NULL,
  error_message text,
  metadata jsonb,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.email_send_state (
  id integer DEFAULT 1 NOT NULL,
  retry_after_until timestamp with time zone,
  batch_size integer DEFAULT 10 NOT NULL,
  send_delay_ms integer DEFAULT 200 NOT NULL,
  auth_email_ttl_minutes integer DEFAULT 15 NOT NULL,
  transactional_email_ttl_minutes integer DEFAULT 60 NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.email_templates (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  key text NOT NULL,
  label text NOT NULL,
  subject text NOT NULL,
  heading text NOT NULL,
  intro text NOT NULL,
  outro text DEFAULT ''::text NOT NULL,
  cta_label text,
  cta_url text,
  show_booking_details boolean DEFAULT true NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.email_unsubscribe_tokens (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  token text NOT NULL,
  email text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  used_at timestamp with time zone
);
CREATE TABLE IF NOT EXISTS public.faqs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  question text NOT NULL,
  answer text NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  active boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.firecrawl_usage_log (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  job_id uuid,
  kind text NOT NULL,
  credits integer DEFAULT 1 NOT NULL,
  detail text,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.guest_message_log (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  booking_id uuid NOT NULL,
  template_key text NOT NULL,
  channel text DEFAULT 'whatsapp'::text NOT NULL,
  sent_by uuid DEFAULT auth.uid(),
  sent_by_email text,
  sent_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.guest_message_templates (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  key text NOT NULL,
  language text DEFAULT 'en'::text NOT NULL,
  label text NOT NULL,
  body text NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  active boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.guide_settlements (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  guide_id uuid NOT NULL,
  direction text DEFAULT 'payout'::text NOT NULL,
  amount_cents integer NOT NULL,
  note text,
  settled_at timestamp with time zone DEFAULT now() NOT NULL,
  actor uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.leads (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text,
  phone text,
  email text,
  language text DEFAULT 'en'::text NOT NULL,
  number_of_people integer,
  preferred_date date,
  preferred_time text,
  tour_id uuid,
  tour_slug text,
  message text,
  source text DEFAULT 'api'::text NOT NULL,
  status text DEFAULT 'new'::text NOT NULL,
  notes text,
  customer_id uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  company text,
  country text,
  city text,
  website text,
  domain text,
  business_type text,
  relevance_reason text,
  source_url text,
  lead_kind text DEFAULT 'customer'::text NOT NULL
);
CREATE TABLE IF NOT EXISTS public.meetup_points (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  address text NOT NULL,
  map_url text,
  latitude double precision,
  longitude double precision,
  instructions text,
  active boolean DEFAULT true NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.ops_booking_activities (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  booking_id uuid NOT NULL,
  action text NOT NULL,
  detail text,
  actor uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.ops_bookings (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  reference text NOT NULL,
  source_booking_id uuid,
  customer_id uuid,
  tour_id uuid,
  tour_name text NOT NULL,
  tour_date date NOT NULL,
  start_time time without time zone DEFAULT '10:00:00'::time without time zone NOT NULL,
  duration_hours numeric DEFAULT 1.5 NOT NULL,
  adults integer DEFAULT 1 NOT NULL,
  children integer DEFAULT 0 NOT NULL,
  guests integer DEFAULT 1 NOT NULL,
  vehicle_qty integer DEFAULT 1 NOT NULL,
  vehicle_type text DEFAULT 'Private Tuk Tuk'::text NOT NULL,
  pickup_location text,
  dropoff_location text,
  guide_id uuid,
  driver_id uuid,
  vehicle_id uuid,
  partner_id uuid,
  base_price numeric DEFAULT 0 NOT NULL,
  vehicle_charges numeric DEFAULT 0 NOT NULL,
  extra_charges numeric DEFAULT 0 NOT NULL,
  discount numeric DEFAULT 0 NOT NULL,
  total numeric DEFAULT 0 NOT NULL,
  deposit_required numeric DEFAULT 0 NOT NULL,
  deposit_paid numeric DEFAULT 0 NOT NULL,
  currency text DEFAULT 'EUR'::text NOT NULL,
  status text DEFAULT 'Pending'::text NOT NULL,
  payment_status text DEFAULT 'Unpaid'::text NOT NULL,
  payment_method text,
  special_requests text,
  internal_notes text,
  created_by uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.ops_change_requests (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  booking_id uuid,
  request_type text DEFAULT 'Change'::text NOT NULL,
  message text NOT NULL,
  status text DEFAULT 'Open'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.ops_customers (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  whatsapp text,
  email text,
  country text,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.ops_partners (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  company text NOT NULL,
  contact_person text,
  email text,
  whatsapp text,
  commission_percent numeric DEFAULT 0 NOT NULL,
  partner_type text DEFAULT 'Hotel'::text NOT NULL,
  status text DEFAULT 'Active'::text NOT NULL,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.ops_payments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  booking_id uuid NOT NULL,
  amount numeric NOT NULL,
  method text DEFAULT 'Cash'::text NOT NULL,
  paid_at timestamp with time zone DEFAULT now() NOT NULL,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.ops_settings (
  id boolean DEFAULT true NOT NULL,
  currency text DEFAULT 'EUR'::text NOT NULL,
  deposit_percent numeric DEFAULT 20 NOT NULL,
  default_start_time time without time zone DEFAULT '10:00:00'::time without time zone NOT NULL,
  default_duration_hours numeric DEFAULT 1.5 NOT NULL,
  business_name text DEFAULT 'Tuk Tuk 24'::text NOT NULL,
  business_phone text,
  business_email text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.ops_staff (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  phone text,
  whatsapp text,
  role text DEFAULT 'Driver'::text NOT NULL,
  languages text[] DEFAULT '{}'::text[] NOT NULL,
  status text DEFAULT 'Active'::text NOT NULL,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  photo_url text,
  bio text,
  dispatch_token text DEFAULT encode(extensions.gen_random_bytes(24), 'hex'::text),
  pin_hash text,
  pin_salt text,
  pin_failed_count integer DEFAULT 0 NOT NULL,
  pin_locked_until timestamp with time zone,
  access_paused boolean DEFAULT false NOT NULL,
  last_seen_at timestamp with time zone
);
CREATE TABLE IF NOT EXISTS public.ops_tours (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  short_description text,
  full_description text,
  duration_hours numeric DEFAULT 1.5 NOT NULL,
  base_price numeric DEFAULT 0 NOT NULL,
  max_guests integer DEFAULT 6 NOT NULL,
  vehicle_type text DEFAULT 'Private Tuk Tuk'::text NOT NULL,
  included text[] DEFAULT '{}'::text[] NOT NULL,
  excluded text[] DEFAULT '{}'::text[] NOT NULL,
  pickup_available boolean DEFAULT true NOT NULL,
  image_url text,
  active boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.ops_vehicles (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  vehicle_type text DEFAULT 'Private Tuk Tuk'::text NOT NULL,
  capacity integer DEFAULT 6 NOT NULL,
  driver_id uuid,
  status text DEFAULT 'Available'::text NOT NULL,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  booking_id uuid,
  stripe_session_id text,
  stripe_payment_intent_id text,
  amount_total integer DEFAULT 0 NOT NULL,
  currency text DEFAULT 'eur'::text NOT NULL,
  payment_status text DEFAULT 'pending'::text NOT NULL,
  customer_name text,
  customer_email text,
  tour_title text,
  tour_slug text,
  guests integer,
  travel_date date,
  raw jsonb,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  provider text DEFAULT 'mollie'::text NOT NULL,
  kind text DEFAULT 'tour'::text NOT NULL
);
CREATE TABLE IF NOT EXISTS public.payment_gateway_secrets (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  provider text NOT NULL,
  mode text NOT NULL,
  secrets_ciphertext text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.payment_gateways (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  provider text NOT NULL,
  label text NOT NULL,
  installed boolean DEFAULT false NOT NULL,
  mode text DEFAULT 'test'::text NOT NULL,
  is_active boolean DEFAULT false NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  config jsonb DEFAULT '{}'::jsonb NOT NULL,
  last_checked_at timestamp with time zone,
  last_check_ok boolean,
  last_check_message text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.private_settings (
  id boolean DEFAULT true NOT NULL,
  owner_notification_email text,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid NOT NULL,
  email text,
  full_name text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  email_alerts boolean DEFAULT false NOT NULL
);
CREATE TABLE IF NOT EXISTS public.promotion_events (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  promotion_id uuid NOT NULL,
  kind text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.promotions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  design text DEFAULT 'classic_gold'::text NOT NULL,
  placement text DEFAULT 'top'::text NOT NULL,
  target text DEFAULT 'all'::text NOT NULL,
  target_slug text,
  headline text DEFAULT ''::text NOT NULL,
  subtext text,
  code text,
  cta_label text,
  cta_url text,
  image_url text,
  badge_text text,
  priority integer DEFAULT 0 NOT NULL,
  dismiss_rule text DEFAULT 'session'::text NOT NULL,
  dismiss_days integer DEFAULT 7 NOT NULL,
  starts_at timestamp with time zone,
  ends_at timestamp with time zone,
  enabled boolean DEFAULT false NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid,
  user_email text,
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  label text,
  enabled boolean DEFAULT true NOT NULL,
  last_sent_at timestamp with time zone,
  last_error text,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.research_jobs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  job_type text NOT NULL,
  mode text,
  query text NOT NULL,
  params jsonb DEFAULT '{}'::jsonb NOT NULL,
  status text DEFAULT 'completed'::text NOT NULL,
  credits_used integer DEFAULT 0 NOT NULL,
  searches integer DEFAULT 0 NOT NULL,
  pages integer DEFAULT 0 NOT NULL,
  leads_found integer DEFAULT 0 NOT NULL,
  sources jsonb DEFAULT '[]'::jsonb NOT NULL,
  result jsonb,
  error text,
  actor uuid,
  actor_email text,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.research_leads (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  job_id uuid,
  company text NOT NULL,
  country text,
  city text,
  website text,
  domain text,
  business_type text,
  tourism_focus text,
  portugal_relevance text,
  lisbon_relevance text,
  email text,
  phone text,
  contact_page text,
  source_url text,
  reason text,
  relevance_score integer,
  status text DEFAULT 'new'::text NOT NULL,
  crm_lead_id uuid,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  audience text DEFAULT 'partner'::text NOT NULL,
  request_summary text,
  travel_dates text,
  group_size text,
  platform text,
  posted_at text
);
CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  tour_id uuid,
  tour_slug text,
  author_name text NOT NULL,
  author_email text,
  rating integer NOT NULL,
  title text,
  body text NOT NULL,
  travel_date date,
  status text DEFAULT 'pending'::text NOT NULL,
  featured boolean DEFAULT false NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  source text DEFAULT 'direct'::text NOT NULL,
  source_url text,
  author_photo_url text
);
CREATE TABLE IF NOT EXISTS public.seo_keywords (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  keyword text NOT NULL,
  intent text DEFAULT 'informational'::text NOT NULL,
  priority text DEFAULT 'medium'::text NOT NULL,
  status text DEFAULT 'not_started'::text NOT NULL,
  target_path text,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.site_settings (
  id boolean DEFAULT true NOT NULL,
  brand_name text DEFAULT 'Tuk Tuk 24'::text NOT NULL,
  logo_url text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  contact_email text,
  contact_phone text,
  whatsapp_phone text,
  address_line1 text,
  address_line2 text,
  city text,
  country text,
  instagram_url text,
  facebook_url text,
  twitter_url text,
  footer_tagline text,
  footer_legal text,
  custom_tour_eyebrow text,
  custom_tour_title text,
  custom_tour_subtitle text,
  hotel_pickup_fee_cents integer DEFAULT 2000 NOT NULL,
  payments_enabled boolean DEFAULT true NOT NULL,
  payments_maintenance_message text DEFAULT 'Online payments are temporarily unavailable while we update our booking system. Please send us your request and we will confirm by email or WhatsApp.'::text NOT NULL,
  hero_image_url text,
  about_image_url text,
  hero_slides jsonb DEFAULT '[]'::jsonb NOT NULL,
  daily_slot_capacity integer DEFAULT 3 NOT NULL,
  payment_provider text DEFAULT 'mollie'::text NOT NULL,
  offer_bar_enabled boolean DEFAULT false NOT NULL,
  offer_bar_text text DEFAULT 'Book direct and save'::text NOT NULL,
  offer_bar_code text,
  whatsapp_reply_line text DEFAULT 'We usually reply within minutes'::text NOT NULL,
  google_review_url text,
  group_discount_enabled boolean DEFAULT true NOT NULL,
  group_discount_tiers jsonb DEFAULT '[{"percent": 5, "min_guests": 3}, {"percent": 10, "min_guests": 5}]'::jsonb NOT NULL,
  promo_banner_enabled boolean DEFAULT false NOT NULL,
  promo_banner_headline text,
  promo_banner_subtext text,
  promo_banner_code text,
  promo_banner_cta_label text,
  promo_banner_cta_url text,
  promo_banner_theme text DEFAULT 'gold'::text NOT NULL,
  promo_banner_starts_at timestamp with time zone,
  promo_banner_ends_at timestamp with time zone,
  auto_reminder_enabled boolean DEFAULT false NOT NULL,
  auto_review_request_enabled boolean DEFAULT false NOT NULL,
  owner_notification_email text DEFAULT 'tuktuklisbon24@gmail.com'::text NOT NULL,
  exit_popup_enabled boolean DEFAULT false NOT NULL,
  exit_popup_headline text,
  exit_popup_subtext text,
  exit_popup_code text,
  exit_popup_cta_label text,
  commission_rate_percent numeric DEFAULT 20 NOT NULL,
  booking_cutoff_hours numeric DEFAULT 3 NOT NULL
);
CREATE TABLE IF NOT EXISTS public.site_status_checks (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  checked_at timestamp with time zone DEFAULT now() NOT NULL,
  url text NOT NULL,
  ok boolean NOT NULL,
  status_code integer,
  response_ms integer,
  error text
);
CREATE TABLE IF NOT EXISTS public.subscribers (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  email text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.suppressed_emails (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  email text NOT NULL,
  reason text NOT NULL,
  metadata jsonb,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.tour_meetup_points (
  tour_id uuid NOT NULL,
  meetup_point_id uuid NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL
);
CREATE TABLE IF NOT EXISTS public.tour_options (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  tour_id uuid NOT NULL,
  duration_minutes integer DEFAULT 60 NOT NULL,
  duration_label text DEFAULT ''::text NOT NULL,
  price numeric(10,2) DEFAULT 0 NOT NULL,
  sale_price numeric(10,2),
  short_description text,
  badge text DEFAULT 'none'::text NOT NULL,
  is_recommended boolean DEFAULT false NOT NULL,
  is_best_value boolean DEFAULT false NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  highlights jsonb DEFAULT '[]'::jsonb NOT NULL,
  itinerary jsonb DEFAULT '[]'::jsonb NOT NULL,
  included jsonb DEFAULT '[]'::jsonb NOT NULL,
  not_included jsonb DEFAULT '[]'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.tours (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  slug text NOT NULL,
  title text NOT NULL,
  category text NOT NULL,
  category_slug text NOT NULL,
  duration text NOT NULL,
  price_from integer DEFAULT 0 NOT NULL,
  image_url text,
  tagline text,
  description text DEFAULT ''::text NOT NULL,
  highlights jsonb DEFAULT '[]'::jsonb NOT NULL,
  itinerary jsonb DEFAULT '[]'::jsonb NOT NULL,
  included jsonb DEFAULT '[]'::jsonb NOT NULL,
  not_included jsonb DEFAULT '[]'::jsonb NOT NULL,
  featured boolean DEFAULT false NOT NULL,
  published boolean DEFAULT true NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  sale_price integer,
  per_person_pricing boolean DEFAULT true NOT NULL,
  seo_title text,
  meta_description text,
  primary_keyword text,
  secondary_keywords text[],
  canonical_url text,
  og_image_url text,
  image_alt text,
  noindex boolean DEFAULT false NOT NULL
);
CREATE TABLE IF NOT EXISTS public.travel_categories (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  slug text NOT NULL,
  name text NOT NULL,
  description text,
  image_url text,
  seo_title text,
  meta_description text,
  sort_order integer DEFAULT 0 NOT NULL,
  active boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.travel_guide_faqs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  guide_id uuid NOT NULL,
  question text NOT NULL,
  answer text NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.travel_guide_redirects (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  from_path text NOT NULL,
  to_path text NOT NULL,
  redirect_type integer DEFAULT 301 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.travel_guide_related_articles (
  guide_id uuid NOT NULL,
  related_guide_id uuid NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL
);
CREATE TABLE IF NOT EXISTS public.travel_guide_related_tours (
  guide_id uuid NOT NULL,
  tour_id uuid NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL
);
CREATE TABLE IF NOT EXISTS public.travel_guide_tags (
  guide_id uuid NOT NULL,
  tag_id uuid NOT NULL
);
CREATE TABLE IF NOT EXISTS public.travel_guides (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  slug text NOT NULL,
  title text NOT NULL,
  category_id uuid,
  excerpt text DEFAULT ''::text NOT NULL,
  quick_answer text,
  content jsonb DEFAULT '[]'::jsonb NOT NULL,
  hero_image_url text,
  hero_image_alt text,
  hero_image_caption text,
  author text DEFAULT 'TukTuk24 Lisbon Team'::text NOT NULL,
  reading_time integer DEFAULT 5 NOT NULL,
  status text DEFAULT 'draft'::text NOT NULL,
  featured boolean DEFAULT false NOT NULL,
  featured_order integer DEFAULT 0 NOT NULL,
  locale text DEFAULT 'en'::text NOT NULL,
  published_at timestamp with time zone,
  content_updated_at timestamp with time zone,
  seo_title text,
  meta_description text,
  canonical_url text,
  og_title text,
  og_description text,
  og_image text,
  robots text DEFAULT 'index, follow'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.travel_tags (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  slug text NOT NULL,
  name text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  role app_role NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS public.web_intel_settings (
  id boolean DEFAULT true NOT NULL,
  monthly_credit_limit integer DEFAULT 500 NOT NULL,
  low_threshold_percent integer DEFAULT 80 NOT NULL,
  paid_usage_enabled boolean DEFAULT false NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE public.admin_audit_log ADD CONSTRAINT admin_audit_log_pkey PRIMARY KEY (id);
ALTER TABLE public.ai_generation_log ADD CONSTRAINT ai_generation_log_pkey PRIMARY KEY (id);
ALTER TABLE public.api_keys ADD CONSTRAINT api_keys_key_prefix_key UNIQUE (key_prefix);
ALTER TABLE public.api_keys ADD CONSTRAINT api_keys_pkey PRIMARY KEY (id);
ALTER TABLE public.api_request_logs ADD CONSTRAINT api_request_logs_pkey PRIMARY KEY (id);
ALTER TABLE public.blog_posts ADD CONSTRAINT blog_posts_slug_key UNIQUE (slug);
ALTER TABLE public.blog_posts ADD CONSTRAINT blog_posts_pkey PRIMARY KEY (id);
ALTER TABLE public.booking_events ADD CONSTRAINT booking_events_pkey PRIMARY KEY (id);
ALTER TABLE public.booking_modifications ADD CONSTRAINT booking_modifications_pkey PRIMARY KEY (id);
ALTER TABLE public.booking_modifications ADD CONSTRAINT booking_modifications_status_check CHECK ((status = ANY (ARRAY['requested'::text, 'approved'::text, 'applied'::text, 'rejected'::text])));
ALTER TABLE public.booking_modifications ADD CONSTRAINT booking_modifications_change_type_check CHECK ((change_type = ANY (ARRAY['add_guests'::text, 'extend_duration'::text, 'admin_adjustment'::text])));
ALTER TABLE public.booking_modifications ADD CONSTRAINT booking_modifications_payment_status_check CHECK ((payment_status = ANY (ARRAY['pending'::text, 'paid'::text, 'waived'::text])));
ALTER TABLE public.booking_payments ADD CONSTRAINT booking_payments_pkey PRIMARY KEY (id);
ALTER TABLE public.bookings ADD CONSTRAINT bookings_pkey PRIMARY KEY (id);
ALTER TABLE public.business_knowledge ADD CONSTRAINT business_knowledge_pkey PRIMARY KEY (id);
ALTER TABLE public.commission_rate_history ADD CONSTRAINT commission_rate_history_pkey PRIMARY KEY (id);
ALTER TABLE public.contact_messages ADD CONSTRAINT contact_messages_pkey PRIMARY KEY (id);
ALTER TABLE public.content_translations ADD CONSTRAINT content_translations_table_name_record_id_field_locale_key UNIQUE (table_name, record_id, field, locale);
ALTER TABLE public.content_translations ADD CONSTRAINT content_translations_pkey PRIMARY KEY (id);
ALTER TABLE public.conversation_messages ADD CONSTRAINT conversation_messages_pkey PRIMARY KEY (id);
ALTER TABLE public.conversations ADD CONSTRAINT conversations_pkey PRIMARY KEY (id);
ALTER TABLE public.cruise_arrivals ADD CONSTRAINT cruise_arrivals_ship_name_arrival_date_key UNIQUE (ship_name, arrival_date);
ALTER TABLE public.cruise_arrivals ADD CONSTRAINT cruise_arrivals_pkey PRIMARY KEY (id);
ALTER TABLE public.custom_tour_components ADD CONSTRAINT custom_tour_components_pkey PRIMARY KEY (id);
ALTER TABLE public.custom_tour_components ADD CONSTRAINT custom_tour_components_price_cents_check CHECK ((price_cents >= 0));
ALTER TABLE public.custom_tour_components ADD CONSTRAINT custom_tour_components_category_check CHECK ((category = ANY (ARRAY['vehicle'::text, 'destination'::text, 'addon'::text, 'duration'::text])));
ALTER TABLE public.destinations ADD CONSTRAINT destinations_slug_key UNIQUE (slug);
ALTER TABLE public.destinations ADD CONSTRAINT destinations_pkey PRIMARY KEY (id);
ALTER TABLE public.discount_codes ADD CONSTRAINT discount_codes_code_key UNIQUE (code);
ALTER TABLE public.discount_codes ADD CONSTRAINT discount_codes_pkey PRIMARY KEY (id);
ALTER TABLE public.discount_redemptions ADD CONSTRAINT discount_redemptions_pkey PRIMARY KEY (id);
ALTER TABLE public.email_send_log ADD CONSTRAINT email_send_log_pkey PRIMARY KEY (id);
ALTER TABLE public.email_send_log ADD CONSTRAINT email_send_log_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'sent'::text, 'suppressed'::text, 'failed'::text, 'bounced'::text, 'complained'::text, 'dlq'::text])));
ALTER TABLE public.email_send_state ADD CONSTRAINT email_send_state_pkey PRIMARY KEY (id);
ALTER TABLE public.email_send_state ADD CONSTRAINT email_send_state_id_check CHECK ((id = 1));
ALTER TABLE public.email_templates ADD CONSTRAINT email_templates_key_key UNIQUE (key);
ALTER TABLE public.email_templates ADD CONSTRAINT email_templates_pkey PRIMARY KEY (id);
ALTER TABLE public.email_unsubscribe_tokens ADD CONSTRAINT email_unsubscribe_tokens_email_key UNIQUE (email);
ALTER TABLE public.email_unsubscribe_tokens ADD CONSTRAINT email_unsubscribe_tokens_token_key UNIQUE (token);
ALTER TABLE public.email_unsubscribe_tokens ADD CONSTRAINT email_unsubscribe_tokens_pkey PRIMARY KEY (id);
ALTER TABLE public.faqs ADD CONSTRAINT faqs_pkey PRIMARY KEY (id);
ALTER TABLE public.firecrawl_usage_log ADD CONSTRAINT firecrawl_usage_log_pkey PRIMARY KEY (id);
ALTER TABLE public.guest_message_log ADD CONSTRAINT guest_message_log_pkey PRIMARY KEY (id);
ALTER TABLE public.guest_message_templates ADD CONSTRAINT guest_message_templates_key_language_key UNIQUE (key, language);
ALTER TABLE public.guest_message_templates ADD CONSTRAINT guest_message_templates_pkey PRIMARY KEY (id);
ALTER TABLE public.guide_settlements ADD CONSTRAINT guide_settlements_pkey PRIMARY KEY (id);
ALTER TABLE public.leads ADD CONSTRAINT leads_pkey PRIMARY KEY (id);
ALTER TABLE public.meetup_points ADD CONSTRAINT meetup_points_pkey PRIMARY KEY (id);
ALTER TABLE public.ops_booking_activities ADD CONSTRAINT ops_booking_activities_pkey PRIMARY KEY (id);
ALTER TABLE public.ops_bookings ADD CONSTRAINT ops_bookings_source_booking_id_key UNIQUE (source_booking_id);
ALTER TABLE public.ops_bookings ADD CONSTRAINT ops_bookings_reference_key UNIQUE (reference);
ALTER TABLE public.ops_bookings ADD CONSTRAINT ops_bookings_pkey PRIMARY KEY (id);
ALTER TABLE public.ops_change_requests ADD CONSTRAINT ops_change_requests_pkey PRIMARY KEY (id);
ALTER TABLE public.ops_customers ADD CONSTRAINT ops_customers_pkey PRIMARY KEY (id);
ALTER TABLE public.ops_partners ADD CONSTRAINT ops_partners_pkey PRIMARY KEY (id);
ALTER TABLE public.ops_payments ADD CONSTRAINT ops_payments_pkey PRIMARY KEY (id);
ALTER TABLE public.ops_settings ADD CONSTRAINT ops_settings_pkey PRIMARY KEY (id);
ALTER TABLE public.ops_settings ADD CONSTRAINT ops_settings_id_check CHECK (id);
ALTER TABLE public.ops_staff ADD CONSTRAINT ops_staff_dispatch_token_key UNIQUE (dispatch_token);
ALTER TABLE public.ops_staff ADD CONSTRAINT ops_staff_pkey PRIMARY KEY (id);
ALTER TABLE public.ops_tours ADD CONSTRAINT ops_tours_pkey PRIMARY KEY (id);
ALTER TABLE public.ops_vehicles ADD CONSTRAINT ops_vehicles_pkey PRIMARY KEY (id);
ALTER TABLE public.orders ADD CONSTRAINT orders_stripe_session_id_key UNIQUE (stripe_session_id);
ALTER TABLE public.orders ADD CONSTRAINT orders_pkey PRIMARY KEY (id);
ALTER TABLE public.payment_gateway_secrets ADD CONSTRAINT payment_gateway_secrets_provider_mode_key UNIQUE (provider, mode);
ALTER TABLE public.payment_gateway_secrets ADD CONSTRAINT payment_gateway_secrets_pkey PRIMARY KEY (id);
ALTER TABLE public.payment_gateways ADD CONSTRAINT payment_gateways_provider_key UNIQUE (provider);
ALTER TABLE public.payment_gateways ADD CONSTRAINT payment_gateways_pkey PRIMARY KEY (id);
ALTER TABLE public.private_settings ADD CONSTRAINT private_settings_pkey PRIMARY KEY (id);
ALTER TABLE public.private_settings ADD CONSTRAINT private_settings_id_check CHECK (id);
ALTER TABLE public.profiles ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);
ALTER TABLE public.promotion_events ADD CONSTRAINT promotion_events_pkey PRIMARY KEY (id);
ALTER TABLE public.promotions ADD CONSTRAINT promotions_pkey PRIMARY KEY (id);
ALTER TABLE public.push_subscriptions ADD CONSTRAINT push_subscriptions_endpoint_key UNIQUE (endpoint);
ALTER TABLE public.push_subscriptions ADD CONSTRAINT push_subscriptions_pkey PRIMARY KEY (id);
ALTER TABLE public.research_jobs ADD CONSTRAINT research_jobs_pkey PRIMARY KEY (id);
ALTER TABLE public.research_leads ADD CONSTRAINT research_leads_pkey PRIMARY KEY (id);
ALTER TABLE public.reviews ADD CONSTRAINT reviews_pkey PRIMARY KEY (id);
ALTER TABLE public.seo_keywords ADD CONSTRAINT seo_keywords_pkey PRIMARY KEY (id);
ALTER TABLE public.seo_keywords ADD CONSTRAINT seo_keywords_status_chk CHECK ((status = ANY (ARRAY['not_started'::text, 'planned'::text, 'draft_created'::text, 'published'::text, 'optimized'::text])));
ALTER TABLE public.seo_keywords ADD CONSTRAINT seo_keywords_priority_chk CHECK ((priority = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text])));
ALTER TABLE public.seo_keywords ADD CONSTRAINT seo_keywords_intent_chk CHECK ((intent = ANY (ARRAY['informational'::text, 'commercial'::text, 'transactional'::text, 'local'::text])));
ALTER TABLE public.site_settings ADD CONSTRAINT site_settings_pkey PRIMARY KEY (id);
ALTER TABLE public.site_status_checks ADD CONSTRAINT site_status_checks_pkey PRIMARY KEY (id);
ALTER TABLE public.subscribers ADD CONSTRAINT subscribers_pkey PRIMARY KEY (id);
ALTER TABLE public.suppressed_emails ADD CONSTRAINT suppressed_emails_email_key UNIQUE (email);
ALTER TABLE public.suppressed_emails ADD CONSTRAINT suppressed_emails_pkey PRIMARY KEY (id);
ALTER TABLE public.suppressed_emails ADD CONSTRAINT suppressed_emails_reason_check CHECK ((reason = ANY (ARRAY['unsubscribe'::text, 'bounce'::text, 'complaint'::text])));
ALTER TABLE public.tour_meetup_points ADD CONSTRAINT tour_meetup_points_pkey PRIMARY KEY (tour_id, meetup_point_id);
ALTER TABLE public.tour_options ADD CONSTRAINT tour_options_pkey PRIMARY KEY (id);
ALTER TABLE public.tour_options ADD CONSTRAINT tour_options_price_nonneg CHECK ((price >= (0)::numeric));
ALTER TABLE public.tour_options ADD CONSTRAINT tour_options_badge_valid CHECK ((badge = ANY (ARRAY['none'::text, 'most_popular'::text, 'best_value'::text, 'recommended'::text])));
ALTER TABLE public.tour_options ADD CONSTRAINT tour_options_sale_nonneg CHECK (((sale_price IS NULL) OR (sale_price >= (0)::numeric)));
ALTER TABLE public.tour_options ADD CONSTRAINT tour_options_minutes_positive CHECK (((duration_minutes > 0) AND (duration_minutes <= 1440)));
ALTER TABLE public.tours ADD CONSTRAINT tours_slug_key UNIQUE (slug);
ALTER TABLE public.tours ADD CONSTRAINT tours_pkey PRIMARY KEY (id);
ALTER TABLE public.travel_categories ADD CONSTRAINT travel_categories_slug_key UNIQUE (slug);
ALTER TABLE public.travel_categories ADD CONSTRAINT travel_categories_pkey PRIMARY KEY (id);
ALTER TABLE public.travel_guide_faqs ADD CONSTRAINT travel_guide_faqs_pkey PRIMARY KEY (id);
ALTER TABLE public.travel_guide_redirects ADD CONSTRAINT travel_guide_redirects_from_path_key UNIQUE (from_path);
ALTER TABLE public.travel_guide_redirects ADD CONSTRAINT travel_guide_redirects_pkey PRIMARY KEY (id);
ALTER TABLE public.travel_guide_related_articles ADD CONSTRAINT travel_guide_related_articles_pkey PRIMARY KEY (guide_id, related_guide_id);
ALTER TABLE public.travel_guide_related_tours ADD CONSTRAINT travel_guide_related_tours_pkey PRIMARY KEY (guide_id, tour_id);
ALTER TABLE public.travel_guide_tags ADD CONSTRAINT travel_guide_tags_pkey PRIMARY KEY (guide_id, tag_id);
ALTER TABLE public.travel_guides ADD CONSTRAINT travel_guides_slug_key UNIQUE (slug);
ALTER TABLE public.travel_guides ADD CONSTRAINT travel_guides_pkey PRIMARY KEY (id);
ALTER TABLE public.travel_tags ADD CONSTRAINT travel_tags_slug_key UNIQUE (slug);
ALTER TABLE public.travel_tags ADD CONSTRAINT travel_tags_pkey PRIMARY KEY (id);
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);
ALTER TABLE public.web_intel_settings ADD CONSTRAINT web_intel_settings_pkey PRIMARY KEY (id);
ALTER TABLE public.web_intel_settings ADD CONSTRAINT web_intel_settings_id_check CHECK (id);
ALTER TABLE public.ai_generation_log ADD CONSTRAINT ai_generation_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.ai_generation_log ADD CONSTRAINT ai_generation_log_post_id_fkey FOREIGN KEY (post_id) REFERENCES blog_posts(id) ON DELETE SET NULL;
ALTER TABLE public.api_request_logs ADD CONSTRAINT api_request_logs_api_key_id_fkey FOREIGN KEY (api_key_id) REFERENCES api_keys(id) ON DELETE SET NULL;
ALTER TABLE public.booking_events ADD CONSTRAINT booking_events_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE;
ALTER TABLE public.booking_modifications ADD CONSTRAINT booking_modifications_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE;
ALTER TABLE public.booking_payments ADD CONSTRAINT booking_payments_guide_id_fkey FOREIGN KEY (guide_id) REFERENCES ops_staff(id) ON DELETE SET NULL;
ALTER TABLE public.booking_payments ADD CONSTRAINT booking_payments_order_id_fkey FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL;
ALTER TABLE public.booking_payments ADD CONSTRAINT booking_payments_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_guide_id_fkey FOREIGN KEY (guide_id) REFERENCES ops_staff(id) ON DELETE SET NULL;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_meetup_point_id_fkey FOREIGN KEY (meetup_point_id) REFERENCES meetup_points(id) ON DELETE SET NULL;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_tour_option_id_fkey FOREIGN KEY (tour_option_id) REFERENCES tour_options(id) ON DELETE SET NULL;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_vehicle_id_fkey FOREIGN KEY (vehicle_id) REFERENCES ops_vehicles(id) ON DELETE SET NULL;
ALTER TABLE public.conversation_messages ADD CONSTRAINT conversation_messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE;
ALTER TABLE public.conversations ADD CONSTRAINT conversations_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES ops_customers(id) ON DELETE SET NULL;
ALTER TABLE public.discount_redemptions ADD CONSTRAINT discount_redemptions_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL;
ALTER TABLE public.discount_redemptions ADD CONSTRAINT discount_redemptions_code_id_fkey FOREIGN KEY (code_id) REFERENCES discount_codes(id) ON DELETE CASCADE;
ALTER TABLE public.firecrawl_usage_log ADD CONSTRAINT firecrawl_usage_log_job_id_fkey FOREIGN KEY (job_id) REFERENCES research_jobs(id) ON DELETE SET NULL;
ALTER TABLE public.guest_message_log ADD CONSTRAINT guest_message_log_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE;
ALTER TABLE public.guide_settlements ADD CONSTRAINT guide_settlements_guide_id_fkey FOREIGN KEY (guide_id) REFERENCES ops_staff(id) ON DELETE CASCADE;
ALTER TABLE public.leads ADD CONSTRAINT leads_tour_id_fkey FOREIGN KEY (tour_id) REFERENCES tours(id) ON DELETE SET NULL;
ALTER TABLE public.leads ADD CONSTRAINT leads_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES ops_customers(id) ON DELETE SET NULL;
ALTER TABLE public.ops_booking_activities ADD CONSTRAINT ops_booking_activities_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES ops_bookings(id) ON DELETE CASCADE;
ALTER TABLE public.ops_bookings ADD CONSTRAINT ops_bookings_driver_id_fkey FOREIGN KEY (driver_id) REFERENCES ops_staff(id) ON DELETE SET NULL;
ALTER TABLE public.ops_bookings ADD CONSTRAINT ops_bookings_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES ops_customers(id) ON DELETE SET NULL;
ALTER TABLE public.ops_bookings ADD CONSTRAINT ops_bookings_guide_id_fkey FOREIGN KEY (guide_id) REFERENCES ops_staff(id) ON DELETE SET NULL;
ALTER TABLE public.ops_bookings ADD CONSTRAINT ops_bookings_partner_id_fkey FOREIGN KEY (partner_id) REFERENCES ops_partners(id) ON DELETE SET NULL;
ALTER TABLE public.ops_bookings ADD CONSTRAINT ops_bookings_source_booking_id_fkey FOREIGN KEY (source_booking_id) REFERENCES bookings(id) ON DELETE SET NULL;
ALTER TABLE public.ops_bookings ADD CONSTRAINT ops_bookings_tour_id_fkey FOREIGN KEY (tour_id) REFERENCES ops_tours(id) ON DELETE SET NULL;
ALTER TABLE public.ops_bookings ADD CONSTRAINT ops_bookings_vehicle_id_fkey FOREIGN KEY (vehicle_id) REFERENCES ops_vehicles(id) ON DELETE SET NULL;
ALTER TABLE public.ops_change_requests ADD CONSTRAINT ops_change_requests_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES ops_bookings(id) ON DELETE CASCADE;
ALTER TABLE public.ops_payments ADD CONSTRAINT ops_payments_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES ops_bookings(id) ON DELETE CASCADE;
ALTER TABLE public.ops_vehicles ADD CONSTRAINT ops_vehicles_driver_id_fkey FOREIGN KEY (driver_id) REFERENCES ops_staff(id) ON DELETE SET NULL;
ALTER TABLE public.orders ADD CONSTRAINT orders_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.promotion_events ADD CONSTRAINT promotion_events_promotion_id_fkey FOREIGN KEY (promotion_id) REFERENCES promotions(id) ON DELETE CASCADE;
ALTER TABLE public.push_subscriptions ADD CONSTRAINT push_subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.research_leads ADD CONSTRAINT research_leads_job_id_fkey FOREIGN KEY (job_id) REFERENCES research_jobs(id) ON DELETE SET NULL;
ALTER TABLE public.research_leads ADD CONSTRAINT research_leads_crm_lead_id_fkey FOREIGN KEY (crm_lead_id) REFERENCES leads(id) ON DELETE SET NULL;
ALTER TABLE public.reviews ADD CONSTRAINT reviews_tour_id_fkey FOREIGN KEY (tour_id) REFERENCES tours(id) ON DELETE CASCADE;
ALTER TABLE public.tour_meetup_points ADD CONSTRAINT tour_meetup_points_tour_id_fkey FOREIGN KEY (tour_id) REFERENCES tours(id) ON DELETE CASCADE;
ALTER TABLE public.tour_meetup_points ADD CONSTRAINT tour_meetup_points_meetup_point_id_fkey FOREIGN KEY (meetup_point_id) REFERENCES meetup_points(id) ON DELETE CASCADE;
ALTER TABLE public.tour_options ADD CONSTRAINT tour_options_tour_id_fkey FOREIGN KEY (tour_id) REFERENCES tours(id) ON DELETE CASCADE;
ALTER TABLE public.travel_guide_faqs ADD CONSTRAINT travel_guide_faqs_guide_id_fkey FOREIGN KEY (guide_id) REFERENCES travel_guides(id) ON DELETE CASCADE;
ALTER TABLE public.travel_guide_related_articles ADD CONSTRAINT travel_guide_related_articles_guide_id_fkey FOREIGN KEY (guide_id) REFERENCES travel_guides(id) ON DELETE CASCADE;
ALTER TABLE public.travel_guide_related_articles ADD CONSTRAINT travel_guide_related_articles_related_guide_id_fkey FOREIGN KEY (related_guide_id) REFERENCES travel_guides(id) ON DELETE CASCADE;
ALTER TABLE public.travel_guide_related_tours ADD CONSTRAINT travel_guide_related_tours_tour_id_fkey FOREIGN KEY (tour_id) REFERENCES tours(id) ON DELETE CASCADE;
ALTER TABLE public.travel_guide_related_tours ADD CONSTRAINT travel_guide_related_tours_guide_id_fkey FOREIGN KEY (guide_id) REFERENCES travel_guides(id) ON DELETE CASCADE;
ALTER TABLE public.travel_guide_tags ADD CONSTRAINT travel_guide_tags_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES travel_tags(id) ON DELETE CASCADE;
ALTER TABLE public.travel_guide_tags ADD CONSTRAINT travel_guide_tags_guide_id_fkey FOREIGN KEY (guide_id) REFERENCES travel_guides(id) ON DELETE CASCADE;
ALTER TABLE public.travel_guides ADD CONSTRAINT travel_guides_category_id_fkey FOREIGN KEY (category_id) REFERENCES travel_categories(id) ON DELETE SET NULL;
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
CREATE INDEX admin_audit_log_entity_idx ON public.admin_audit_log USING btree (entity, entity_id, created_at DESC);
CREATE INDEX ai_generation_log_created_idx ON public.ai_generation_log USING btree (created_at DESC);
CREATE INDEX api_request_logs_ip_time ON public.api_request_logs USING btree (ip, created_at DESC);
CREATE INDEX api_request_logs_key_time ON public.api_request_logs USING btree (key_prefix, created_at DESC);
CREATE INDEX booking_events_booking_idx ON public.booking_events USING btree (booking_id, created_at DESC);
CREATE INDEX booking_payments_booking_idx ON public.booking_payments USING btree (booking_id);
CREATE INDEX booking_payments_guide_idx ON public.booking_payments USING btree (guide_id);
CREATE INDEX bookings_email_idx ON public.bookings USING btree (lower(email));
CREATE INDEX bookings_tour_status_idx ON public.bookings USING btree (tour_status);
CREATE INDEX bookings_travel_date_idx ON public.bookings USING btree (travel_date);
CREATE INDEX commission_rate_history_effective_from_idx ON public.commission_rate_history USING btree (effective_from DESC);
CREATE INDEX conversation_messages_thread ON public.conversation_messages USING btree (conversation_id, sent_at);
CREATE INDEX cruise_arrivals_date_idx ON public.cruise_arrivals USING btree (arrival_date);
CREATE INDEX destinations_published_idx ON public.destinations USING btree (published, sort_order);
CREATE INDEX firecrawl_usage_log_created_at_idx ON public.firecrawl_usage_log USING btree (created_at DESC);
CREATE INDEX guest_message_log_booking_idx ON public.guest_message_log USING btree (booking_id, sent_at DESC);
CREATE INDEX idx_content_translations_lookup ON public.content_translations USING btree (table_name, record_id, locale);
CREATE INDEX idx_email_send_log_created ON public.email_send_log USING btree (created_at DESC);
CREATE INDEX idx_email_send_log_message ON public.email_send_log USING btree (message_id);
CREATE INDEX idx_email_send_log_recipient ON public.email_send_log USING btree (recipient_email);
CREATE INDEX idx_suppressed_emails_email ON public.suppressed_emails USING btree (email);
CREATE INDEX idx_unsubscribe_tokens_token ON public.email_unsubscribe_tokens USING btree (token);
CREATE INDEX leads_created_idx ON public.leads USING btree (created_at DESC);
CREATE INDEX leads_domain_idx ON public.leads USING btree (domain);
CREATE INDEX leads_lead_kind_idx ON public.leads USING btree (lead_kind);
CREATE INDEX ops_activities_booking_idx ON public.ops_booking_activities USING btree (booking_id);
CREATE INDEX ops_bookings_customer_idx ON public.ops_bookings USING btree (customer_id);
CREATE INDEX ops_bookings_date_idx ON public.ops_bookings USING btree (tour_date);
CREATE INDEX ops_bookings_status_idx ON public.ops_bookings USING btree (status);
CREATE INDEX ops_customers_name_idx ON public.ops_customers USING btree (lower(name));
CREATE INDEX ops_payments_booking_idx ON public.ops_payments USING btree (booking_id);
CREATE INDEX orders_created_at_idx ON public.orders USING btree (created_at DESC);
CREATE INDEX orders_kind_idx ON public.orders USING btree (kind);
CREATE INDEX orders_status_idx ON public.orders USING btree (payment_status);
CREATE INDEX promotion_events_promo_idx ON public.promotion_events USING btree (promotion_id, kind);
CREATE INDEX promotions_active_idx ON public.promotions USING btree (enabled, placement, priority DESC);
CREATE INDEX push_subscriptions_user_idx ON public.push_subscriptions USING btree (user_id);
CREATE INDEX research_jobs_created_at_idx ON public.research_jobs USING btree (created_at DESC);
CREATE INDEX research_leads_audience_idx ON public.research_leads USING btree (audience);
CREATE INDEX research_leads_domain_idx ON public.research_leads USING btree (domain);
CREATE INDEX research_leads_status_idx ON public.research_leads USING btree (status, created_at DESC);
CREATE INDEX reviews_featured_idx ON public.reviews USING btree (featured) WHERE (featured = true);
CREATE INDEX reviews_slug_status_idx ON public.reviews USING btree (tour_slug, status);
CREATE INDEX reviews_tour_status_idx ON public.reviews USING btree (tour_id, status);
CREATE INDEX site_status_checks_checked_at_idx ON public.site_status_checks USING btree (checked_at DESC);
CREATE INDEX tour_meetup_points_meetup_idx ON public.tour_meetup_points USING btree (meetup_point_id);
CREATE INDEX tour_options_tour_idx ON public.tour_options USING btree (tour_id, sort_order);
CREATE INDEX travel_guide_faqs_guide_idx ON public.travel_guide_faqs USING btree (guide_id);
CREATE INDEX travel_guides_category_idx ON public.travel_guides USING btree (category_id);
CREATE INDEX travel_guides_status_idx ON public.travel_guides USING btree (status);
CREATE UNIQUE INDEX booking_payments_order_uniq ON public.booking_payments USING btree (order_id) WHERE (order_id IS NOT NULL);
CREATE UNIQUE INDEX bookings_booking_reference_key ON public.bookings USING btree (booking_reference);
CREATE UNIQUE INDEX bookings_guest_token_key ON public.bookings USING btree (guest_token);
CREATE UNIQUE INDEX bookings_idempotency_key_uniq ON public.bookings USING btree (idempotency_key) WHERE (idempotency_key IS NOT NULL);
CREATE UNIQUE INDEX conversation_messages_external ON public.conversation_messages USING btree (external_id) WHERE (external_id IS NOT NULL);
CREATE UNIQUE INDEX conversations_phone_channel ON public.conversations USING btree (phone, channel);
CREATE UNIQUE INDEX idx_email_send_log_message_sent_unique ON public.email_send_log USING btree (message_id) WHERE (status = 'sent'::text);
CREATE UNIQUE INDEX idx_subscribers_email ON public.subscribers USING btree (lower(email));
CREATE OR REPLACE FUNCTION public.bookings_set_reference()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE yr text; n integer;
BEGIN
  IF NEW.booking_reference IS NULL THEN
    yr := to_char(coalesce(NEW.created_at, now()), 'YYYY');
    SELECT coalesce(max(substring(booking_reference from 9)::int), 0) + 1 INTO n
      FROM public.bookings WHERE booking_reference LIKE 'TT-' || yr || '-%';
    NEW.booking_reference := 'TT-' || yr || '-' || lpad(n::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.delete_email(queue_name text, message_id bigint)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pgmq', 'extensions'
AS $function$
BEGIN
  RETURN pgmq.delete(queue_name, message_id);
EXCEPTION WHEN undefined_table THEN
  RETURN FALSE;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.email_queue_dispatch()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pgmq.q_auth_emails)
     AND NOT EXISTS (SELECT 1 FROM pgmq.q_transactional_emails) THEN
    BEGIN
      -- Serialize disarm against email_queue_wake on a shared advisory lock, then
      -- re-read under it: an enqueue racing the unschedule either committed (we
      -- see its row and leave the cron) or waits and re-arms after we commit.
      PERFORM pg_catalog.pg_advisory_xact_lock(7700000000000001);
      IF EXISTS (SELECT 1 FROM pgmq.q_auth_emails)
         OR EXISTS (SELECT 1 FROM pgmq.q_transactional_emails) THEN
        RETURN;
      END IF;
      PERFORM cron.unschedule('process-email-queue');
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'email_queue_dispatch: cron unschedule failed: %', SQLERRM;
    END;
    RETURN;
  END IF;

  IF (SELECT retry_after_until FROM public.email_send_state WHERE id = 1) > now() THEN
    RETURN;
  END IF;

  PERFORM net.http_post(
    url := 'https://project--3d285bca-d152-4b64-a8eb-198a16edfec3.lovable.app/lovable/email/queue/process',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Lovable-Context', 'cron',
      'Authorization', 'Bearer ' || (
        SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_service_role_key'
      )
    ),
    body := '{}'::jsonb
  );
END;
$function$
;

CREATE OR REPLACE FUNCTION public.email_queue_wake()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  -- Runs inside the enqueue transaction; the outer handler guarantees nothing
  -- below can roll back the customer's email. Shared advisory lock serializes
  -- arming against email_queue_dispatch's disarm.
  PERFORM pg_catalog.pg_advisory_xact_lock(7700000000000001);
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-email-queue') THEN
    BEGIN
      PERFORM cron.schedule('process-email-queue', '5 seconds', $cron$ SELECT public.email_queue_dispatch(); $cron$);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'email_queue_wake: cron schedule failed: %', SQLERRM;
    END;
  END IF;

  BEGIN
    PERFORM net.http_post(
      url := 'https://project--3d285bca-d152-4b64-a8eb-198a16edfec3.lovable.app/lovable/email/queue/process',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Lovable-Context', 'cron',
        'Authorization', 'Bearer ' || (
          SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_service_role_key'
        )
      ),
      body := '{}'::jsonb
    );
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'email_queue_wake failed (enqueue preserved): %', SQLERRM;
  RETURN NULL;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.enqueue_email(queue_name text, payload jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pgmq', 'extensions'
AS $function$
BEGIN
  RETURN pgmq.send(queue_name, payload);
EXCEPTION WHEN undefined_table THEN
  PERFORM pgmq.create(queue_name);
  RETURN pgmq.send(queue_name, payload);
END;
$function$
;

CREATE OR REPLACE FUNCTION public.move_to_dlq(source_queue text, dlq_name text, message_id bigint, payload jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pgmq', 'extensions'
AS $function$
DECLARE new_id BIGINT;
BEGIN
  SELECT pgmq.send(dlq_name, payload) INTO new_id;
  PERFORM pgmq.delete(source_queue, message_id);
  RETURN new_id;
EXCEPTION WHEN undefined_table THEN
  BEGIN
    PERFORM pgmq.create(dlq_name);
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  SELECT pgmq.send(dlq_name, payload) INTO new_id;
  BEGIN
    PERFORM pgmq.delete(source_queue, message_id);
  EXCEPTION WHEN undefined_table THEN
    NULL;
  END;
  RETURN new_id;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.read_email_batch(queue_name text, batch_size integer, vt integer)
 RETURNS TABLE(msg_id bigint, read_ct integer, message jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pgmq', 'extensions'
AS $function$
BEGIN
  RETURN QUERY SELECT r.msg_id, r.read_ct, r.message FROM pgmq.read(queue_name, vt, batch_size) r;
EXCEPTION WHEN undefined_table THEN
  PERFORM pgmq.create(queue_name);
  RETURN;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.reviews_sanitize_public_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT private.has_role(auth.uid(), 'admin'::app_role) THEN
    NEW.author_email := NULL;
    NEW.status := 'pending';
    NEW.featured := false;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.role_rank(_role app_role)
 RETURNS integer
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  SELECT CASE _role
    WHEN 'owner' THEN 30
    WHEN 'admin' THEN 30
    WHEN 'manager' THEN 20
    WHEN 'staff' THEN 10
    ELSE 0
  END
$function$
;

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin new.updated_at = now(); return new; end $function$
;

CREATE OR REPLACE FUNCTION public.travel_guides_slug_redirect()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.slug IS DISTINCT FROM OLD.slug THEN
    DELETE FROM public.travel_guide_redirects
      WHERE from_path = '/lisbon-guide/' || NEW.slug;
    UPDATE public.travel_guide_redirects
      SET to_path = '/lisbon-guide/' || NEW.slug
      WHERE to_path = '/lisbon-guide/' || OLD.slug;
    INSERT INTO public.travel_guide_redirects (from_path, to_path, redirect_type)
      VALUES ('/lisbon-guide/' || OLD.slug, '/lisbon-guide/' || NEW.slug, 301)
      ON CONFLICT (from_path) DO UPDATE SET to_path = EXCLUDED.to_path;
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.validate_review()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.rating < 1 OR NEW.rating > 5 THEN
    RAISE EXCEPTION 'rating must be between 1 and 5';
  END IF;
  IF NEW.status NOT IN ('pending','approved','hidden') THEN
    RAISE EXCEPTION 'status must be pending, approved, or hidden';
  END IF;
  IF length(trim(NEW.author_name)) = 0 THEN
    RAISE EXCEPTION 'author_name required';
  END IF;
  IF length(trim(NEW.body)) < 5 THEN
    RAISE EXCEPTION 'review body too short';
  END IF;
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION authz.has_min_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = _user_id
      AND public.role_rank(ur.role) >= public.role_rank(_role)
  )
$function$
;

CREATE OR REPLACE FUNCTION private.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
  SELECT CASE
    WHEN _role = 'admin'::public.app_role THEN EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = _user_id
        AND ur.role IN ('admin'::public.app_role, 'owner'::public.app_role, 'manager'::public.app_role)
    )
    ELSE EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = _user_id AND ur.role = _role
    )
  END
$function$
;

CREATE OR REPLACE VIEW public.reviews_public WITH (security_invoker=true) AS
 SELECT id,
    tour_id,
    tour_slug,
    author_name,
    rating,
    title,
    body,
    travel_date,
    status,
    featured,
    created_at,
    updated_at,
    source,
    source_url,
    author_photo_url
   FROM reviews
  WHERE (status = 'approved'::text);
CREATE TRIGGER api_keys_updated BEFORE UPDATE ON public.api_keys FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER blog_updated BEFORE UPDATE ON public.blog_posts FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER booking_modifications_updated BEFORE UPDATE ON public.booking_modifications FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER bookings_set_reference BEFORE INSERT ON public.bookings FOR EACH ROW EXECUTE FUNCTION bookings_set_reference();
CREATE TRIGGER conversations_updated BEFORE UPDATE ON public.conversations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER cruise_arrivals_updated_at BEFORE UPDATE ON public.cruise_arrivals FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER discount_codes_updated BEFORE UPDATE ON public.discount_codes FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER email_templates_updated BEFORE UPDATE ON public.email_templates FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER faqs_set_updated_at BEFORE UPDATE ON public.faqs FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER gmt_updated BEFORE UPDATE ON public.guest_message_templates FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER leads_updated BEFORE UPDATE ON public.leads FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER meetup_points_updated BEFORE UPDATE ON public.meetup_points FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER orders_updated BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER payment_gateway_secrets_updated BEFORE UPDATE ON public.payment_gateway_secrets FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER payment_gateways_updated BEFORE UPDATE ON public.payment_gateways FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER profiles_set_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER promotions_updated BEFORE UPDATE ON public.promotions FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER reviews_sanitize_public_insert BEFORE INSERT ON public.reviews FOR EACH ROW EXECUTE FUNCTION reviews_sanitize_public_insert();
CREATE TRIGGER reviews_updated BEFORE UPDATE ON public.reviews FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER reviews_validate BEFORE INSERT OR UPDATE ON public.reviews FOR EACH ROW EXECUTE FUNCTION validate_review();
CREATE TRIGGER set_custom_tour_components_updated_at BEFORE UPDATE ON public.custom_tour_components FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER site_settings_updated BEFORE UPDATE ON public.site_settings FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER t_ops_bookings BEFORE UPDATE ON public.ops_bookings FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER t_ops_change_requests BEFORE UPDATE ON public.ops_change_requests FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER t_ops_customers BEFORE UPDATE ON public.ops_customers FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER t_ops_partners BEFORE UPDATE ON public.ops_partners FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER t_ops_settings BEFORE UPDATE ON public.ops_settings FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER t_ops_staff BEFORE UPDATE ON public.ops_staff FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER t_ops_tours BEFORE UPDATE ON public.ops_tours FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER t_ops_vehicles BEFORE UPDATE ON public.ops_vehicles FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER tour_options_updated BEFORE UPDATE ON public.tour_options FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER tours_updated BEFORE UPDATE ON public.tours FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER travel_categories_updated BEFORE UPDATE ON public.travel_categories FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER travel_guide_faqs_updated BEFORE UPDATE ON public.travel_guide_faqs FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER travel_guide_redirects_updated BEFORE UPDATE ON public.travel_guide_redirects FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER travel_guides_slug_redirect AFTER UPDATE OF slug ON public.travel_guides FOR EACH ROW EXECUTE FUNCTION travel_guides_slug_redirect();
CREATE TRIGGER travel_guides_updated BEFORE UPDATE ON public.travel_guides FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER travel_tags_updated BEFORE UPDATE ON public.travel_tags FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER update_business_knowledge_updated_at BEFORE UPDATE ON public.business_knowledge FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER update_destinations_updated_at BEFORE UPDATE ON public.destinations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER update_seo_keywords_updated_at BEFORE UPDATE ON public.seo_keywords FOR EACH ROW EXECUTE FUNCTION set_updated_at();
ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_generation_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.api_request_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_modifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.booking_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_knowledge ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commission_rate_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cruise_arrivals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_tour_components ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discount_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discount_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_send_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_send_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_unsubscribe_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.firecrawl_usage_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_message_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_message_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guide_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meetup_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_booking_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_change_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_partners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_tours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ops_vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_gateway_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_gateways ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.private_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promotion_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seo_keywords ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_status_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppressed_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tour_meetup_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tour_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_guide_faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_guide_redirects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_guide_related_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_guide_related_tours ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_guide_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_guides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.travel_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.web_intel_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin_audit_log staff insert" ON public.admin_audit_log AS PERMISSIVE FOR INSERT TO public WITH CHECK (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "admin_audit_log staff read" ON public.admin_audit_log AS PERMISSIVE FOR SELECT TO public USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "Content team can add AI log entries" ON public.ai_generation_log AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "Content team can view AI log" ON public.ai_generation_log AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "Owners manage api keys" ON public.api_keys AS PERMISSIVE FOR ALL TO authenticated USING (authz.has_min_role(auth.uid(), 'owner'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'owner'::app_role));
CREATE POLICY "Owners read api logs" ON public.api_request_logs AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'owner'::app_role));
CREATE POLICY "blog admin write" ON public.blog_posts AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "blog public read" ON public.blog_posts AS PERMISSIVE FOR SELECT TO public USING (
CASE
    WHEN (auth.role() = 'authenticated'::text) THEN ((published = true) OR private.has_role(auth.uid(), 'admin'::app_role))
    ELSE (published = true)
END);
CREATE POLICY "Admins add booking events" ON public.booking_events AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins read booking events" ON public.booking_events AS PERMISSIVE FOR SELECT TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "booking events staff insert" ON public.booking_events AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "booking events staff read" ON public.booking_events AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "Admins manage booking modifications" ON public.booking_modifications AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "booking_payments manager delete" ON public.booking_payments AS PERMISSIVE FOR DELETE TO public USING (authz.has_min_role(auth.uid(), 'manager'::app_role));
CREATE POLICY "booking_payments manager insert" ON public.booking_payments AS PERMISSIVE FOR INSERT TO public WITH CHECK (authz.has_min_role(auth.uid(), 'manager'::app_role));
CREATE POLICY "booking_payments manager update" ON public.booking_payments AS PERMISSIVE FOR UPDATE TO public USING (authz.has_min_role(auth.uid(), 'manager'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'manager'::app_role));
CREATE POLICY "booking_payments staff read" ON public.booking_payments AS PERMISSIVE FOR SELECT TO public USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "bookings admin delete" ON public.bookings AS PERMISSIVE FOR DELETE TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "bookings admin read" ON public.bookings AS PERMISSIVE FOR SELECT TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "bookings admin update" ON public.bookings AS PERMISSIVE FOR UPDATE TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "bookings public insert" ON public.bookings AS PERMISSIVE FOR INSERT TO anon, authenticated WITH CHECK (((char_length(customer_name) >= 1) AND (char_length(customer_name) <= 200) AND (char_length(email) >= 3) AND (char_length(email) <= 200) AND (char_length(COALESCE(notes, ''::text)) <= 2000) AND (guests >= 1) AND (guests <= 50) AND (status = 'new'::text) AND (payment_status = ANY (ARRAY['unpaid'::text, 'pending'::text, 'request'::text])) AND (COALESCE(amount_total, 0) = 0) AND (COALESCE(total_estimate, 0) = 0) AND (COALESCE(discount_cents, 0) = 0) AND (discount_code IS NULL)));
CREATE POLICY "bookings staff read" ON public.bookings AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "bookings staff update" ON public.bookings AS PERMISSIVE FOR UPDATE TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY bookings_admin_insert ON public.bookings AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Managers can write business knowledge" ON public.business_knowledge AS PERMISSIVE FOR ALL TO authenticated USING (authz.has_min_role(auth.uid(), 'manager'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'manager'::app_role));
CREATE POLICY "Staff can manage business knowledge" ON public.business_knowledge AS PERMISSIVE FOR ALL TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "Staff can read business knowledge" ON public.business_knowledge AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "Owners can read commission rate history" ON public.commission_rate_history AS PERMISSIVE FOR SELECT TO authenticated USING ((private.has_role(auth.uid(), 'owner'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "contact admin delete" ON public.contact_messages AS PERMISSIVE FOR DELETE TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "contact admin read" ON public.contact_messages AS PERMISSIVE FOR SELECT TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "contact admin update" ON public.contact_messages AS PERMISSIVE FOR UPDATE TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "contact public insert" ON public.contact_messages AS PERMISSIVE FOR INSERT TO public WITH CHECK ((((char_length(name) >= 1) AND (char_length(name) <= 200)) AND ((char_length(email) >= 3) AND (char_length(email) <= 200)) AND ((char_length(message) >= 1) AND (char_length(message) <= 5000))));
CREATE POLICY "contact staff read" ON public.contact_messages AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "contact staff update" ON public.contact_messages AS PERMISSIVE FOR UPDATE TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "Public can read translations of published content" ON public.content_translations AS PERMISSIVE FOR SELECT TO anon, authenticated USING (
CASE table_name
    WHEN 'tours'::text THEN (EXISTS ( SELECT 1
       FROM tours t
      WHERE ((t.id = content_translations.record_id) AND (t.published = true))))
    WHEN 'blog_posts'::text THEN (EXISTS ( SELECT 1
       FROM blog_posts b
      WHERE ((b.id = content_translations.record_id) AND (b.published = true))))
    WHEN 'travel_guides'::text THEN (EXISTS ( SELECT 1
       FROM travel_guides g
      WHERE ((g.id = content_translations.record_id) AND (g.status = 'published'::text))))
    WHEN 'faqs'::text THEN (EXISTS ( SELECT 1
       FROM faqs f
      WHERE ((f.id = content_translations.record_id) AND (f.active = true))))
    WHEN 'travel_categories'::text THEN (EXISTS ( SELECT 1
       FROM travel_categories c
      WHERE ((c.id = content_translations.record_id) AND (c.active = true))))
    ELSE false
END);
CREATE POLICY "Staff can manage content translations" ON public.content_translations AS PERMISSIVE FOR ALL TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "Managers write conversation messages" ON public.conversation_messages AS PERMISSIVE FOR ALL TO authenticated USING (authz.has_min_role(auth.uid(), 'manager'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'manager'::app_role));
CREATE POLICY "Staff read conversation messages" ON public.conversation_messages AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "Managers write conversations" ON public.conversations AS PERMISSIVE FOR ALL TO authenticated USING (authz.has_min_role(auth.uid(), 'manager'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'manager'::app_role));
CREATE POLICY "Staff read conversations" ON public.conversations AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "Admins manage components" ON public.custom_tour_components AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Anon view active components" ON public.custom_tour_components AS PERMISSIVE FOR SELECT TO anon USING ((active = true));
CREATE POLICY "Authenticated view components" ON public.custom_tour_components AS PERMISSIVE FOR SELECT TO authenticated USING (((active = true) OR private.has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Managers can write destinations" ON public.destinations AS PERMISSIVE FOR ALL TO authenticated USING (authz.has_min_role(auth.uid(), 'manager'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'manager'::app_role));
CREATE POLICY "Published destinations are public" ON public.destinations AS PERMISSIVE FOR SELECT TO public USING ((published = true));
CREATE POLICY "Staff can read all destinations" ON public.destinations AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "Owners manage discount codes" ON public.discount_codes AS PERMISSIVE FOR ALL TO authenticated USING (authz.has_min_role(auth.uid(), 'owner'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'owner'::app_role));
CREATE POLICY "Admins read discount redemptions" ON public.discount_redemptions AS PERMISSIVE FOR SELECT TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins read email send log" ON public.email_send_log AS PERMISSIVE FOR SELECT TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Service role can insert send log" ON public.email_send_log AS PERMISSIVE FOR INSERT TO public WITH CHECK ((auth.role() = 'service_role'::text));
CREATE POLICY "Service role can read send log" ON public.email_send_log AS PERMISSIVE FOR SELECT TO public USING ((auth.role() = 'service_role'::text));
CREATE POLICY "Service role can update send log" ON public.email_send_log AS PERMISSIVE FOR UPDATE TO public USING ((auth.role() = 'service_role'::text)) WITH CHECK ((auth.role() = 'service_role'::text));
CREATE POLICY "Service role can manage send state" ON public.email_send_state AS PERMISSIVE FOR ALL TO public USING ((auth.role() = 'service_role'::text)) WITH CHECK ((auth.role() = 'service_role'::text));
CREATE POLICY "Admins manage email templates" ON public.email_templates AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins read email templates" ON public.email_templates AS PERMISSIVE FOR SELECT TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Service role can insert tokens" ON public.email_unsubscribe_tokens AS PERMISSIVE FOR INSERT TO public WITH CHECK ((auth.role() = 'service_role'::text));
CREATE POLICY "Service role can mark tokens as used" ON public.email_unsubscribe_tokens AS PERMISSIVE FOR UPDATE TO public USING ((auth.role() = 'service_role'::text)) WITH CHECK ((auth.role() = 'service_role'::text));
CREATE POLICY "Service role can read tokens" ON public.email_unsubscribe_tokens AS PERMISSIVE FOR SELECT TO public USING ((auth.role() = 'service_role'::text));
CREATE POLICY "faqs admin delete" ON public.faqs AS PERMISSIVE FOR DELETE TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "faqs admin insert" ON public.faqs AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "faqs admin read all" ON public.faqs AS PERMISSIVE FOR SELECT TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "faqs admin update" ON public.faqs AS PERMISSIVE FOR UPDATE TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "faqs public read active" ON public.faqs AS PERMISSIVE FOR SELECT TO anon, authenticated USING ((active = true));
CREATE POLICY "Staff read firecrawl usage" ON public.firecrawl_usage_log AS PERMISSIVE FOR SELECT TO authenticated USING ((private.has_role(auth.uid(), 'staff'::app_role) OR private.has_role(auth.uid(), 'manager'::app_role) OR private.has_role(auth.uid(), 'owner'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "gml staff insert" ON public.guest_message_log AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((authz.has_min_role(auth.uid(), 'staff'::app_role) AND (sent_by = auth.uid())));
CREATE POLICY "gml staff read" ON public.guest_message_log AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "gmt admin write" ON public.guest_message_templates AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "gmt staff read" ON public.guest_message_templates AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "Owners read settlements" ON public.guide_settlements AS PERMISSIVE FOR SELECT TO authenticated USING ((private.has_role(auth.uid(), 'owner'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Owners write settlements" ON public.guide_settlements AS PERMISSIVE FOR ALL TO authenticated USING ((private.has_role(auth.uid(), 'owner'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role))) WITH CHECK ((private.has_role(auth.uid(), 'owner'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Managers write leads" ON public.leads AS PERMISSIVE FOR ALL TO authenticated USING (authz.has_min_role(auth.uid(), 'manager'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'manager'::app_role));
CREATE POLICY "Staff read leads" ON public.leads AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "meetup_points manager delete" ON public.meetup_points AS PERMISSIVE FOR DELETE TO public USING (authz.has_min_role(auth.uid(), 'manager'::app_role));
CREATE POLICY "meetup_points manager insert" ON public.meetup_points AS PERMISSIVE FOR INSERT TO public WITH CHECK (authz.has_min_role(auth.uid(), 'manager'::app_role));
CREATE POLICY "meetup_points manager update" ON public.meetup_points AS PERMISSIVE FOR UPDATE TO public USING (authz.has_min_role(auth.uid(), 'manager'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'manager'::app_role));
CREATE POLICY "meetup_points public read active" ON public.meetup_points AS PERMISSIVE FOR SELECT TO public USING ((active = true));
CREATE POLICY "meetup_points staff read" ON public.meetup_points AS PERMISSIVE FOR SELECT TO public USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "admins manage ops_activities" ON public.ops_booking_activities AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "ops activities staff insert" ON public.ops_booking_activities AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "ops activities staff read" ON public.ops_booking_activities AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "admins manage ops_bookings" ON public.ops_bookings AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "ops bookings staff read" ON public.ops_bookings AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "ops bookings staff update" ON public.ops_bookings AS PERMISSIVE FOR UPDATE TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "admins manage ops_change_requests" ON public.ops_change_requests AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "ops requests staff read" ON public.ops_change_requests AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "admins manage ops_customers" ON public.ops_customers AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "ops customers staff read" ON public.ops_customers AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "admins manage ops_partners" ON public.ops_partners AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "admins manage ops_payments" ON public.ops_payments AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "admins manage ops_settings" ON public.ops_settings AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "admins manage ops_staff" ON public.ops_staff AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "ops staff staff read" ON public.ops_staff AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "admins manage ops_tours" ON public.ops_tours AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "ops tours staff read" ON public.ops_tours AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "admins manage ops_vehicles" ON public.ops_vehicles AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "ops vehicles staff read" ON public.ops_vehicles AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "orders admin delete" ON public.orders AS PERMISSIVE FOR DELETE TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "orders admin read" ON public.orders AS PERMISSIVE FOR SELECT TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "orders admin update" ON public.orders AS PERMISSIVE FOR UPDATE TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "payment gateway secrets deny direct access" ON public.payment_gateway_secrets AS PERMISSIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY "payment gateways owner all" ON public.payment_gateways AS PERMISSIVE FOR ALL TO authenticated USING (authz.has_min_role(auth.uid(), 'owner'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'owner'::app_role));
CREATE POLICY "Owners read private settings" ON public.private_settings AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'owner'::app_role));
CREATE POLICY "Owners write private settings" ON public.private_settings AS PERMISSIVE FOR ALL TO authenticated USING (authz.has_min_role(auth.uid(), 'owner'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'owner'::app_role));
CREATE POLICY "profiles insert self" ON public.profiles AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((id = auth.uid()));
CREATE POLICY "profiles owner delete" ON public.profiles AS PERMISSIVE FOR DELETE TO authenticated USING (authz.has_min_role(auth.uid(), 'owner'::app_role));
CREATE POLICY "profiles owner manage" ON public.profiles AS PERMISSIVE FOR ALL TO authenticated USING (authz.has_min_role(auth.uid(), 'owner'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'owner'::app_role));
CREATE POLICY "profiles read own or owner" ON public.profiles AS PERMISSIVE FOR SELECT TO authenticated USING (((id = auth.uid()) OR authz.has_min_role(auth.uid(), 'owner'::app_role)));
CREATE POLICY "profiles self read" ON public.profiles AS PERMISSIVE FOR SELECT TO authenticated USING (((id = auth.uid()) OR authz.has_min_role(auth.uid(), 'staff'::app_role)));
CREATE POLICY "profiles self upsert" ON public.profiles AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((id = auth.uid()) OR authz.has_min_role(auth.uid(), 'owner'::app_role)));
CREATE POLICY "profiles update" ON public.profiles AS PERMISSIVE FOR UPDATE TO authenticated USING (((id = auth.uid()) OR authz.has_min_role(auth.uid(), 'owner'::app_role))) WITH CHECK (((id = auth.uid()) OR authz.has_min_role(auth.uid(), 'owner'::app_role)));
CREATE POLICY "profiles update own" ON public.profiles AS PERMISSIVE FOR UPDATE TO authenticated USING ((id = auth.uid())) WITH CHECK ((id = auth.uid()));
CREATE POLICY "Anyone can record promotion events" ON public.promotion_events AS PERMISSIVE FOR INSERT TO public WITH CHECK ((kind = ANY (ARRAY['impression'::text, 'code_copy'::text, 'cta_click'::text])));
CREATE POLICY "Staff can read promotion events" ON public.promotion_events AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "Managers can manage promotions" ON public.promotions AS PERMISSIVE FOR ALL TO authenticated USING (authz.has_min_role(auth.uid(), 'manager'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'manager'::app_role));
CREATE POLICY "Public can read enabled promotions" ON public.promotions AS PERMISSIVE FOR SELECT TO public USING ((enabled = true));
CREATE POLICY "Staff can read all promotions" ON public.promotions AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "Users manage their own push devices" ON public.push_subscriptions AS PERMISSIVE FOR ALL TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));
CREATE POLICY "Staff read research jobs" ON public.research_jobs AS PERMISSIVE FOR SELECT TO authenticated USING ((private.has_role(auth.uid(), 'staff'::app_role) OR private.has_role(auth.uid(), 'manager'::app_role) OR private.has_role(auth.uid(), 'owner'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Staff read research leads" ON public.research_leads AS PERMISSIVE FOR SELECT TO authenticated USING ((private.has_role(auth.uid(), 'staff'::app_role) OR private.has_role(auth.uid(), 'manager'::app_role) OR private.has_role(auth.uid(), 'owner'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "Approved reviews are public" ON public.reviews AS PERMISSIVE FOR SELECT TO anon, authenticated USING ((status = 'approved'::text));
CREATE POLICY "reviews admin delete" ON public.reviews AS PERMISSIVE FOR DELETE TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "reviews admin read" ON public.reviews AS PERMISSIVE FOR SELECT TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "reviews admin update" ON public.reviews AS PERMISSIVE FOR UPDATE TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "reviews public submit" ON public.reviews AS PERMISSIVE FOR INSERT TO anon, authenticated WITH CHECK (((status = 'pending'::text) AND (featured = false) AND (author_email IS NULL)));
CREATE POLICY "Managers can write keywords" ON public.seo_keywords AS PERMISSIVE FOR ALL TO authenticated USING (authz.has_min_role(auth.uid(), 'manager'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'manager'::app_role));
CREATE POLICY "Staff can read keywords" ON public.seo_keywords AS PERMISSIVE FOR SELECT TO authenticated USING (authz.has_min_role(auth.uid(), 'staff'::app_role));
CREATE POLICY "site settings owner write" ON public.site_settings AS PERMISSIVE FOR ALL TO authenticated USING (authz.has_min_role(auth.uid(), 'owner'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'owner'::app_role));
CREATE POLICY "site settings public read" ON public.site_settings AS PERMISSIVE FOR SELECT TO public USING ((id = true));
CREATE POLICY "Admins can delete subscribers" ON public.subscribers AS PERMISSIVE FOR DELETE TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can view subscribers" ON public.subscribers AS PERMISSIVE FOR SELECT TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Anyone can subscribe" ON public.subscribers AS PERMISSIVE FOR INSERT TO anon, authenticated WITH CHECK (((email IS NOT NULL) AND ((length(email) >= 5) AND (length(email) <= 254)) AND (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'::text)));
CREATE POLICY "Service role can insert suppressed emails" ON public.suppressed_emails AS PERMISSIVE FOR INSERT TO public WITH CHECK ((auth.role() = 'service_role'::text));
CREATE POLICY "Service role can read suppressed emails" ON public.suppressed_emails AS PERMISSIVE FOR SELECT TO public USING ((auth.role() = 'service_role'::text));
CREATE POLICY "tour_meetup_points manager delete" ON public.tour_meetup_points AS PERMISSIVE FOR DELETE TO public USING (authz.has_min_role(auth.uid(), 'manager'::app_role));
CREATE POLICY "tour_meetup_points manager insert" ON public.tour_meetup_points AS PERMISSIVE FOR INSERT TO public WITH CHECK (authz.has_min_role(auth.uid(), 'manager'::app_role));
CREATE POLICY "tour_meetup_points manager update" ON public.tour_meetup_points AS PERMISSIVE FOR UPDATE TO public USING (authz.has_min_role(auth.uid(), 'manager'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'manager'::app_role));
CREATE POLICY "tour_meetup_points public read" ON public.tour_meetup_points AS PERMISSIVE FOR SELECT TO public USING (((EXISTS ( SELECT 1
   FROM meetup_points mp
  WHERE ((mp.id = tour_meetup_points.meetup_point_id) AND (mp.active = true)))) OR authz.has_min_role(auth.uid(), 'staff'::app_role)));
CREATE POLICY "tour options admin write" ON public.tour_options AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "tour options public read" ON public.tour_options AS PERMISSIVE FOR SELECT TO anon, authenticated USING (((is_active = true) OR ((auth.uid() IS NOT NULL) AND private.has_role(auth.uid(), 'admin'::app_role))));
CREATE POLICY "tours admin write" ON public.tours AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "tours public read" ON public.tours AS PERMISSIVE FOR SELECT TO public USING (
CASE
    WHEN (auth.role() = 'authenticated'::text) THEN ((published = true) OR private.has_role(auth.uid(), 'admin'::app_role))
    ELSE (published = true)
END);
CREATE POLICY "travel_categories admin all" ON public.travel_categories AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "travel_categories public read" ON public.travel_categories AS PERMISSIVE FOR SELECT TO anon, authenticated USING ((active = true));
CREATE POLICY "travel_guide_faqs admin all" ON public.travel_guide_faqs AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "travel_guide_faqs public read" ON public.travel_guide_faqs AS PERMISSIVE FOR SELECT TO anon, authenticated USING ((EXISTS ( SELECT 1
   FROM travel_guides g
  WHERE ((g.id = travel_guide_faqs.guide_id) AND (g.status = 'published'::text)))));
CREATE POLICY "travel_guide_redirects admin all" ON public.travel_guide_redirects AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "travel_guide_redirects public read" ON public.travel_guide_redirects AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "travel_guide_related_articles admin all" ON public.travel_guide_related_articles AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "travel_guide_related_articles public read" ON public.travel_guide_related_articles AS PERMISSIVE FOR SELECT TO anon, authenticated USING ((EXISTS ( SELECT 1
   FROM travel_guides g
  WHERE ((g.id = travel_guide_related_articles.guide_id) AND (g.status = 'published'::text)))));
CREATE POLICY "travel_guide_related_tours admin all" ON public.travel_guide_related_tours AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "travel_guide_related_tours public read" ON public.travel_guide_related_tours AS PERMISSIVE FOR SELECT TO anon, authenticated USING ((EXISTS ( SELECT 1
   FROM travel_guides g
  WHERE ((g.id = travel_guide_related_tours.guide_id) AND (g.status = 'published'::text)))));
CREATE POLICY "travel_guide_tags admin all" ON public.travel_guide_tags AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "travel_guide_tags public read" ON public.travel_guide_tags AS PERMISSIVE FOR SELECT TO anon, authenticated USING ((EXISTS ( SELECT 1
   FROM travel_guides g
  WHERE ((g.id = travel_guide_tags.guide_id) AND (g.status = 'published'::text)))));
CREATE POLICY "travel_guides admin all" ON public.travel_guides AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "travel_guides public read" ON public.travel_guides AS PERMISSIVE FOR SELECT TO anon, authenticated USING ((status = 'published'::text));
CREATE POLICY "travel_tags admin all" ON public.travel_tags AS PERMISSIVE FOR ALL TO authenticated USING (private.has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (private.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "travel_tags public read" ON public.travel_tags AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "user_roles owner manage" ON public.user_roles AS PERMISSIVE FOR ALL TO authenticated USING (authz.has_min_role(auth.uid(), 'owner'::app_role)) WITH CHECK (authz.has_min_role(auth.uid(), 'owner'::app_role));
CREATE POLICY "users see own roles" ON public.user_roles AS PERMISSIVE FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR authz.has_min_role(auth.uid(), 'owner'::app_role)));
CREATE POLICY "Staff read web intel settings" ON public.web_intel_settings AS PERMISSIVE FOR SELECT TO authenticated USING ((private.has_role(auth.uid(), 'staff'::app_role) OR private.has_role(auth.uid(), 'manager'::app_role) OR private.has_role(auth.uid(), 'owner'::app_role) OR private.has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "media admin delete" ON storage.objects AS PERMISSIVE FOR DELETE TO authenticated USING (((bucket_id = 'media'::text) AND private.has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "media admin update" ON storage.objects AS PERMISSIVE FOR UPDATE TO authenticated USING (((bucket_id = 'media'::text) AND private.has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "media admin upload" ON storage.objects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'media'::text) AND private.has_role(auth.uid(), 'admin'::app_role)));
CREATE POLICY "media public read" ON storage.objects AS PERMISSIVE FOR SELECT TO anon, authenticated USING ((bucket_id = 'media'::text));

-- Allow app roles to call the role-check helpers used in security rules
GRANT USAGE ON SCHEMA private, authz TO anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA private, authz TO anon, authenticated, service_role;
