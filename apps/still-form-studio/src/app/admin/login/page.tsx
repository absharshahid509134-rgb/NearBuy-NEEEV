import { adminConfigured, staffConfigured } from '@/lib/auth';
import { LoginForm } from './LoginForm';

export const dynamic = 'force-dynamic';

export default function AdminLoginPage() {
  const configured = adminConfigured() || staffConfigured();
  return (
    <div className="wrap form-narrow" style={{ paddingTop: 32, paddingBottom: 48 }}>
      <p className="breadcrumbs">Still Form Studio · Private</p>
      <h1>Admin sign-in</h1>
      {!configured ? (
        <p className="notice error" role="alert">
          Admin is not configured. Set <code>AUTH_SECRET</code> and <code>ADMIN_EMAIL</code> with{' '}
          <code>ADMIN_PASSWORD</code> (or <code>ADMIN_PASSWORD_SCRYPT</code>) in the server environment
          (see <code>.env.example</code>) before signing in. An optional STAFF account uses{' '}
          <code>STAFF_EMAIL</code> / <code>STAFF_PASSWORD(_SCRYPT)</code>.
        </p>
      ) : (
        <>
          <p className="muted" style={{ marginTop: 8 }}>
            ADMIN has full access; STAFF can work orders and customers. Repeated failed attempts lock sign-in temporarily.
          </p>
          <LoginForm />
        </>
      )}
    </div>
  );
}
