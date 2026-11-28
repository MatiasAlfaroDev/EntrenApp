-- Local development data only (supabase db reset). Never runs against the hosted project.
-- Dev accounts, password for both: entreno-dev-1
--   coach@entreno.test   owner of "Entreno Club"
--   atleta@entreno.test  athlete, no coach until they redeem the invite DEMO2026

insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                        confirmation_token, recovery_token, email_change_token_new, email_change)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated',
   'coach@entreno.test', extensions.crypt('entreno-dev-1', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"full_name":"Coach Demo"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222', 'authenticated', 'authenticated',
   'atleta@entreno.test', extensions.crypt('entreno-dev-1', extensions.gen_salt('bf')), now(),
   '{"provider":"email","providers":["email"]}', '{"full_name":"Atleta Prueba"}', now(), now(), '', '', '', '');

insert into auth.identities (id, user_id, provider_id, identity_data, provider, created_at, updated_at, last_sign_in_at)
select gen_random_uuid(), id, id::text, json_build_object('sub', id::text, 'email', email)::jsonb, 'email', now(), now(), now()
  from auth.users where email in ('coach@entreno.test', 'atleta@entreno.test');

insert into public.organizations (id, name) values ('33333333-3333-3333-3333-333333333333', 'Entreno Club');
insert into public.org_members (org_id, user_id, role)
values ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'owner');
insert into public.invites (org_id, coach_id, code, max_uses, expires_at)
values ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', 'DEMO2026', 50, now() + interval '1 year');
