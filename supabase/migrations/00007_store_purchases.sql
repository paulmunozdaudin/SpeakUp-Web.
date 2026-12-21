-- App purchases checked by our own server (no RevenueCat): after a
-- purchase, and each time the app opens, the app sends the store's proof
-- (Google Play purchase token / App Store transaction id) to
-- /api/purchases/verify, which asks Google Play or the App Store and saves
-- the answer on the account. Run in the Supabase SQL editor (or
-- `supabase db push`).

alter table public.profiles
  add column if not exists store text check (store in ('apple', 'google')),
  add column if not exists store_plan text check (store_plan in ('weekly', 'monthly', 'yearly')),
  -- Apple's original transaction id, or Google's purchase token: what the
  -- server checks again later, from any phone.
  add column if not exists store_id text;

-- One store subscription unlocks one account at a time (it moves to the
-- account that last sent it).
create unique index if not exists profiles_store_id_idx
  on public.profiles (store_id)
  where store_id is not null;

-- Same rule as 00004/00005/00006: only the server (service role) may write the
-- billing columns, never the person's own session.
create or replace function public.protect_billing_columns()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if auth.role() <> 'service_role' then
    new.subscription_status := old.subscription_status;
    new.stripe_customer_id := old.stripe_customer_id;
    new.stripe_subscription_id := old.stripe_subscription_id;
    new.lemonsqueezy_customer_id := old.lemonsqueezy_customer_id;
    new.lemonsqueezy_subscription_id := old.lemonsqueezy_subscription_id;
    new.current_period_end := old.current_period_end;
    new.referred_by := old.referred_by;
    new.store := old.store;
    new.store_plan := old.store_plan;
    new.store_id := old.store_id;
  end if;
  return new;
end;
$$;
