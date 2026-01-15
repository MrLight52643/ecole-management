import { createClient } from '@/lib/supabase/server';
import { getCurrentUser, getCurrentUserRole } from '@/lib/auth/actions';

export default async function DebugRolePage() {
  const supabase = await createClient();

  // Récupérer l'utilisateur
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  // Récupérer le rôle via la fonction
  const role = await getCurrentUserRole();

  // Requête directe à la table
  let accountData = null;
  let accountError = null;
  if (user) {
    const result = await supabase
      .from('professeur_accounts')
      .select('*')
      .eq('user_id', user.id)
      .eq('actif', true)
      .maybeSingle();

    accountData = result.data;
    accountError = result.error;
  }

  return (
    <div className="container mx-auto p-8 max-w-4xl">
      <h1 className="text-3xl font-bold mb-6">🔍 Debug Authentification</h1>

      <div className="space-y-6">
        {/* User Info */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">👤 Utilisateur Auth</h2>
          {userError ? (
            <p className="text-red-600">Erreur: {userError.message}</p>
          ) : user ? (
            <pre className="bg-gray-100 p-4 rounded overflow-x-auto text-sm">
              {JSON.stringify({
                id: user.id,
                email: user.email,
                created_at: user.created_at,
              }, null, 2)}
            </pre>
          ) : (
            <p className="text-gray-600">❌ Aucun utilisateur connecté</p>
          )}
        </div>

        {/* Role from Function */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">🎭 Rôle (getCurrentUserRole)</h2>
          <div className="bg-gray-100 p-4 rounded">
            <p className="font-mono text-lg">
              {role ? (
                <span className="text-green-600">✅ {role}</span>
              ) : (
                <span className="text-red-600">❌ null</span>
              )}
            </p>
          </div>
        </div>

        {/* Account Data */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">📊 Professeur Account (requête directe)</h2>
          {accountError ? (
            <div className="bg-red-50 border border-red-200 p-4 rounded">
              <p className="text-red-800 font-semibold">Erreur:</p>
              <pre className="text-sm mt-2">{JSON.stringify(accountError, null, 2)}</pre>
            </div>
          ) : accountData ? (
            <pre className="bg-gray-100 p-4 rounded overflow-x-auto text-sm">
              {JSON.stringify(accountData, null, 2)}
            </pre>
          ) : (
            <p className="text-gray-600">❌ Aucune donnée trouvée</p>
          )}
        </div>

        {/* SQL Function Test */}
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4">⚙️ Test Fonction SQL get_user_role()</h2>
          <p className="text-sm text-gray-600 mb-4">
            Cette fonction doit être testée directement dans Supabase SQL Editor avec:
          </p>
          <pre className="bg-gray-900 text-green-400 p-4 rounded text-sm">
SELECT get_user_role();
          </pre>
        </div>

        {/* Actions */}
        <div className="bg-blue-50 border border-blue-200 p-6 rounded-lg">
          <h3 className="font-semibold mb-2">🔧 Actions de dépannage:</h3>
          <ol className="list-decimal list-inside space-y-2 text-sm">
            <li>Si user_id est présent mais role est null → Problème RLS ou fonction SQL</li>
            <li>Si accountError montre "Row not found" → Vérifier que l'entrée existe dans professeur_accounts</li>
            <li>Si accountError montre une erreur de permissions → RLS bloque la lecture</li>
            <li>Vérifier les cookies de session (DevTools → Application → Cookies)</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
