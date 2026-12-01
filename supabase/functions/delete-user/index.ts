// Supabase Edge Function: delete-user
// Deletes the currently authenticated user.
// Deploy with: supabase functions deploy delete-user
//
// This function must run with the service_role key on the server.
// Never put the service_role key in the mobile app.

import { createClient } from 'npm:@supabase/supabase-js@2';

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return new Response(JSON.stringify({ error: 'Missing authorization header' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');

  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    return new Response(JSON.stringify({ error: 'Server configuration error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Verify the caller using their JWT.
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // Use the service role client only on the server to delete the user.
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const userId = userData.user.id;

  // Remove the user's avatar files from storage before deleting the account.
  const { data: avatarFiles, error: avatarListError } = await adminClient.storage
    .from('avatars')
    .list(userId, { limit: 100 });

  if (avatarListError) {
    console.error('[delete-user] Failed to list avatar files', avatarListError.message);
  } else if (avatarFiles && avatarFiles.length > 0) {
    const paths = avatarFiles.map((file) => `${userId}/${file.name}`);
    const { error: avatarRemoveError } = await adminClient.storage
      .from('avatars')
      .remove(paths);
    if (avatarRemoveError) {
      console.error('[delete-user] Failed to remove avatar files', avatarRemoveError.message);
    }
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId);

  if (deleteError) {
    return new Response(JSON.stringify({ error: deleteError.message }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
});
