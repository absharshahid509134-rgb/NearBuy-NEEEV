import { adminConfigured } from '@/lib/auth';
import { LoginForm } from './LoginForm';

export const dynamic = 'force-dynamic';

export default function AdminLoginPage() {
  return (
    <>
      <h1>Admin sign-in</h1>
      {!adminConfigured() ? (
        <p className="notice error" role="alert">
          Admin is not configured. Set <code>AUTH_SECRET</code> and <code>ADMIN_PASSWORD</code> in the
          server environment (see <code>.env.example</code>) before signing in.
        </p>
      ) : (
        <LoginForm />
      )}
    </>
  );
}
