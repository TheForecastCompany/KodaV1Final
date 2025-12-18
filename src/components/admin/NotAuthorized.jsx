// src/components/admin/NotAuthorized.jsx
import { Link } from 'react-router-dom';

export default function NotAuthorized() {
  return (
    <div style={{ textAlign: 'center', marginTop: '50px' }}>
      <h2>🚫 Access Denied</h2>
      <p>You must be an admin to view this page.</p>
      <Link to="/admin-auth">Return to Login</Link>
    </div>
  );
}
