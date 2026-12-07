import { createClient } from '@supabase/supabase-js';

// Clave publicable: está pensada para ir dentro de la app.
// La seguridad real la dan el login y las reglas RLS de la base de datos.
const SUPABASE_URL = 'https://utdycrxjihlgkyohetwo.supabase.co';
const SUPABASE_KEY = 'sb_publishable_1n6hwdA2iCtqCPkIKkeI1g__1Grdazp';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'myapp-auth' }
});
