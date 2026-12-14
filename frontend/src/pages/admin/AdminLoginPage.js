import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, Mail, AlertCircle, ArrowLeft } from 'lucide-react';
import { useAdminAuth } from '../../context/AdminAuthContext';

function AdminLoginPage() {
  const [email, setEmail] = useState('admin@karandeep.in');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAdminAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const loggedAdmin = await login(email, password);
      if (loggedAdmin?.role === 'STAFF') {
        navigate('/admin/orders');
      } else {
        navigate('/admin/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid credentials');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-wine flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-ivory border-2 border-gold/60 p-8 shadow-2xl">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-burgundy font-semibold mb-6 hover:text-wine"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Website
        </Link>

        <div className="text-center mb-8">
          <div className="w-14 h-14 mx-auto mb-3 bg-wine border border-gold flex items-center justify-center">
            <span className="font-serif text-gold text-3xl font-bold">K</span>
          </div>
          <h1 className="font-serif text-3xl text-wine font-semibold">KARANDEEP</h1>
          <p className="text-xs uppercase tracking-[0.22em] text-burgundy mt-1">
            Restaurant Admin Portal
          </p>
        </div>

        {error && (
          <div className="mb-5 bg-red-50 border border-red-300 text-red-800 px-3.5 py-2.5 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs uppercase tracking-wider text-charcoal/75 font-semibold mb-1.5">
              Admin Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-charcoal/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-gold/45 text-sm focus:outline-none focus:border-burgundy"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-charcoal/75 font-semibold mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-charcoal/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-gold/45 text-sm focus:outline-none focus:border-burgundy"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 bg-burgundy text-ivory hover:bg-wine disabled:opacity-60 text-xs uppercase tracking-[0.22em] font-bold transition-colors"
          >
            {submitting ? 'Signing In...' : 'Sign In to Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default AdminLoginPage;
