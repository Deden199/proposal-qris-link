import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import { sitesApi } from '../api/sites';
import { AlertCircle, ArrowLeft, Info } from 'lucide-react';

const SiteCreate = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);
  
  const [form, setForm] = useState({
    name: '',
    domain: '',
    domain_whitelist: '',
    path_whitelist: '/deposit, /topup',
    launcx_api_key: '',
    launcx_callback_secret: '',
    launcx_environment: 'production',
    panel_url: '',
  });
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    try {
      const data = {
        name: form.name,
        domain: form.domain,
        domain_whitelist: form.domain_whitelist
          ? form.domain_whitelist.split(',').map(d => d.trim())
          : [form.domain],
        path_whitelist: form.path_whitelist
          .split(',')
          .map(p => p.trim())
          .filter(Boolean),
        launcx_config: {
          api_key: form.launcx_api_key,
          callback_secret: form.launcx_callback_secret,
          environment: form.launcx_environment,
          base_url: form.launcx_environment === 'staging'
            ? 'https://staging.launcx.com/api/v1'
            : 'https://live.launcx.com/api/v1'
        },
        panel_config: {
          url: form.panel_url
        }
      };
      
      const result = await sitesApi.create(data);
      if (result.success) {
        setSuccess(result.data);
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create site');
    } finally {
      setLoading(false);
    }
  };
  
  if (success) {
    return (
      <Layout>
        <div className="max-w-2xl mx-auto" data-testid="site-created">
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-8 text-center">
            <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Site Created!</h2>
            <p className="text-slate-400 mb-6">Your site has been configured successfully</p>
            
            <div className="bg-slate-900 rounded-xl p-6 text-left mb-6">
              <h3 className="text-white font-semibold mb-4">Important URLs</h3>
              <div className="space-y-4">
                <div>
                  <label className="text-slate-400 text-sm">Callback URL (for Launcx)</label>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="flex-1 bg-slate-800 px-3 py-2 rounded text-sm text-emerald-400 overflow-x-auto">
                      {success.callback_url}
                    </code>
                  </div>
                </div>
                <div>
                  <label className="text-slate-400 text-sm">Inject Script URL</label>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="flex-1 bg-slate-800 px-3 py-2 rounded text-sm text-cyan-400 overflow-x-auto">
                      {success.inject_script_url}
                    </code>
                  </div>
                </div>
                <div>
                  <label className="text-slate-400 text-sm">Site API Key</label>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="flex-1 bg-slate-800 px-3 py-2 rounded text-sm text-yellow-400 font-mono">
                      {success.site_api_key}
                    </code>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="flex gap-4 justify-center">
              <button
                onClick={() => navigate(`/sites/${success.id}`)}
                className="px-6 py-3 bg-emerald-500 text-white font-semibold rounded-lg hover:bg-emerald-600 transition-colors"
              >
                View Site Details
              </button>
              <button
                onClick={() => navigate('/sites')}
                className="px-6 py-3 bg-slate-800 text-white font-semibold rounded-lg hover:bg-slate-700 transition-colors"
              >
                Back to Sites
              </button>
            </div>
          </div>
        </div>
      </Layout>
    );
  }
  
  return (
    <Layout>
      <div className="max-w-2xl mx-auto" data-testid="site-create-page">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => navigate('/sites')}
            className="flex items-center gap-2 text-slate-400 hover:text-white mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Sites
          </button>
          <h1 className="text-3xl font-bold text-white">Add New Site</h1>
          <p className="text-slate-400 mt-2">Configure a new domain for QRIS auto-approve</p>
        </div>
        
        {error && (
          <div className="flex items-center gap-2 p-4 mb-6 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400">
            <AlertCircle className="w-5 h-5" />
            <span>{error}</span>
          </div>
        )}
        
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Info */}
          <div className="bg-slate-900 rounded-2xl p-6 border border-slate-800">
            <h2 className="text-lg font-bold text-white mb-4">Basic Information</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">Site Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  data-testid="site-name-input"
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-lg text-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                  placeholder="My Site"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">Primary Domain</label>
                <input
                  type="text"
                  value={form.domain}
                  onChange={(e) => setForm({ ...form, domain: e.target.value })}
                  data-testid="domain-input"
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-lg text-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                  placeholder="example.com"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">
                  Domain Whitelist (comma-separated)
                </label>
                <input
                  type="text"
                  value={form.domain_whitelist}
                  onChange={(e) => setForm({ ...form, domain_whitelist: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-lg text-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                  placeholder="example.com, www.example.com"
                />
                <p className="text-slate-500 text-xs mt-1">Leave empty to use primary domain only</p>
              </div>
            </div>
          </div>
          
          {/* Launcx Config */}
          <div className="bg-slate-900 rounded-2xl p-6 border border-slate-800">
            <h2 className="text-lg font-bold text-white mb-4">Launcx Configuration</h2>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">API Key</label>
                <input
                  type="password"
                  value={form.launcx_api_key}
                  onChange={(e) => setForm({ ...form, launcx_api_key: e.target.value })}
                  data-testid="launcx-api-key-input"
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-lg text-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none font-mono"
                  placeholder="lx_live_xxxxx"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">Callback Secret</label>
                <input
                  type="password"
                  value={form.launcx_callback_secret}
                  onChange={(e) => setForm({ ...form, launcx_callback_secret: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-lg text-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none font-mono"
                  placeholder="cb_secret_xxxxx"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-2">Environment</label>
                <select
                  value={form.launcx_environment}
                  onChange={(e) => setForm({ ...form, launcx_environment: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-lg text-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                >
                  <option value="production">Production</option>
                  <option value="staging">Staging</option>
                </select>
              </div>
            </div>
          </div>
          
          {/* Panel Config */}
          <div className="bg-slate-900 rounded-2xl p-6 border border-slate-800">
            <h2 className="text-lg font-bold text-white mb-4">Panel Configuration (Bot)</h2>
            
            <div className="flex items-start gap-3 p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg mb-4">
              <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
              <p className="text-blue-300 text-sm">
                The bot will navigate to this URL to auto-approve deposits. 
                Make sure your panel session is logged in.
              </p>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-slate-400 mb-2">Panel URL (Pending Deposits Page)</label>
              <input
                type="url"
                value={form.panel_url}
                onChange={(e) => setForm({ ...form, panel_url: e.target.value })}
                data-testid="panel-url-input"
                className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-lg text-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none"
                placeholder="https://panel.example.com/deposit/pending"
                required
              />
            </div>
          </div>
          
          {/* Submit */}
          <div className="flex gap-4">
            <button
              type="submit"
              disabled={loading}
              data-testid="create-site-btn"
              className="flex-1 py-3 bg-gradient-to-r from-emerald-500 to-cyan-500 text-white font-semibold rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {loading ? 'Creating...' : 'Create Site'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/sites')}
              className="px-6 py-3 bg-slate-800 text-white font-semibold rounded-lg hover:bg-slate-700 transition-colors"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
};

export default SiteCreate;
