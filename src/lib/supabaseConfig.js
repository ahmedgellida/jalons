// Projet Supabase intégré à l'application (facultatif).
// Laissés vides, l'URL et/ou la clé se saisissent dans Paramètres → Synchronisation sur chaque appareil.
// Renseignés, ces champs disparaissent : il ne reste que l'e-mail, le mot de passe et la phrase secrète.
//
// La clé « publishable » (sb_publishable_…) ou « anon » est faite pour être publique : la sécurité
// repose sur la Row Level Security de supabase/schema.sql. Ne mettez JAMAIS ici la clé « secret »
// ou « service_role ».
export const SUPABASE_URL = 'https://tnurudebdhfxnaeiwdfx.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_PEOI4Hr3kTUlW8YqeLNdbg__6mMYg_P';

// Clé publique VAPID des notifications push (publique par nature ; la clé privée correspondante
// n'existe que dans les secrets de la fonction Supabase « send-reminders »).
export const VAPID_PUBLIC_KEY = 'BN7JrH4Oz-Clvl6JVBCep67uNOlgfqZMXGcFPkatgxcf4jDzAI8Lj4DbqlTcPPcyUS0AOAa83OXZRKLb2l7LAIw';
