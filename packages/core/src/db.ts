// One typed Supabase client factory for both apps.

import { createClient } from '@supabase/supabase-js';
import type { Database } from './db.types';

export type Tables<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Row'];
export type Insert<T extends keyof Database['public']['Tables']> = Database['public']['Tables'][T]['Insert'];

// Local stack in development (`npm run db:start`); the hosted project in production builds.
// Publishable keys are meant to ship in clients; access is decided by RLS.
const LOCAL = { url: 'http://127.0.0.1:54321', key: 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH' };
const HOSTED = { url: 'https://lqutcgsgdsmmgdcusrja.supabase.co', key: 'sb_publishable_V77sjzc9eOcwbxEaic91cw_j0Ur9HDt' };

export function makeClient(dev: boolean, storageKey: string) {
  const { url, key } = dev ? LOCAL : HOSTED;
  return createClient<Database>(url, key, { auth: { persistSession: true, autoRefreshToken: true, storageKey } });
}
export type DB = ReturnType<typeof makeClient>;
