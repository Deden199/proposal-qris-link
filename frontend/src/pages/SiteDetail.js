import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import CodeBlock from '../components/CodeBlock';
import { sitesApi } from '../api/sites';
import { ArrowLeft, Globe, Bot, Code, Trash2, RefreshCw } from 'lucide-react';

const SiteDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [site, setSite] = useState(null);
  const [botStatus, setBotStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  
  const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:8001';
  
  useEffect(() => {
    loadSite();
  }, [id]);
  
  const loadSite = async () => {
    try {
      const [siteResult, botResult] = await Promise.all([
        sitesApi.get(id),
        sitesApi.getBotStatus(id)
      ]);
      
      if (siteResult.success) setSite(siteResult.data);
      if (botResult.success) setBotStatus(botResult.data);
    } catch (err) {
      console.error('Failed to load site:', err);
    } finally {
      setLoading(false);
    }
  };
  
  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this site?')) return;
    
    try {
      await sitesApi.delete(id);
      navigate('/sites');
    } catch (err) {
      alert('Failed to delete site');
    }
  };
  
  const getInjectCode = () => {
    return `<script src="${BACKEND_URL}/api/sites/${id}/inject.js"></script>`;
  };
  
  if (loading) {
    return (
      <Layout>
        <div className="text-center py-16 text-slate-400">Loading...</div>
      </Layout>
    );
  }
  
  if (!site) {
    return (
      <Layout>
        <div className="text-center py-16">
          <p className="text-red-400 mb-4">Site not found</p>
          <button onClick={() => navigate('/sites')} className="text-emerald-400 hover:underline">
            Back to Sites
          </button>
        </div>
      </Layout>
    );
  }
  
  return (
    <Layout>
      <div className="space-y-6" data-testid="site-detail-page">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <button
              onClick={() => navigate('/sites')}
              className="flex items-center gap-2 text-slate-400 hover:text-white mb-4"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Sites
            </button>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-500 rounded-xl flex items-center justify-center">
                <Globe className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white">{site.name}</h1>
                <p className="text-slate-400">{site.domain}</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <StatusBadge status={site.status} />
            <button
              onClick={handleDelete}
              className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>
        </div>
        
        {/* Tabs */}
        <div className="border-b border-slate-800">
          <nav className="flex gap-6">
            {['overview', 'integration', 'bot'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`pb-4 px-2 font-medium capitalize transition-colors ${
                  activeTab === tab
                    ? 'text-emerald-400 border-b-2 border-emerald-400'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </nav>
        </div>
        
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Stats */}
            <div className="bg-slate-900 rounded-2xl p-6 border border-slate-800">
              <h2 className="text-lg font-bold text-white mb-4">Statistics</h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-800 rounded-xl p-4">
                  <p className="text-slate-400 text-sm">Total Orders</p>
                  <p className="text-2xl font-bold text-white mt-1">{site.total_orders}</p>
                </div>
                <div className="bg-slate-800 rounded-xl p-4">
                  <p className="text-slate-400 text-sm">Approved</p>
                  <p className="text-2xl font-bold text-emerald-400 mt-1">{site.total_approved}</p>
                </div>
              </div>
            </div>
            
            {/* Config */}
            <div className="bg-slate-900 rounded-2xl p-6 border border-slate-800">
              <h2 className="text-lg font-bold text-white mb-4">Configuration</h2>
              <div className="space-y-4">
                <div>
                  <p className="text-slate-400 text-sm">Domain Whitelist</p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {site.domain_whitelist?.map((d, i) => (
                      <span key={i} className="px-2 py-1 bg-slate-800 rounded text-sm text-white">
                        {d}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-slate-400 text-sm">Path Whitelist</p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {site.path_whitelist?.map((p, i) => (
                      <span key={i} className="px-2 py-1 bg-slate-800 rounded text-sm text-cyan-400 font-mono">
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            
            {/* URLs */}
            <div className="lg:col-span-2 bg-slate-900 rounded-2xl p-6 border border-slate-800">
              <h2 className="text-lg font-bold text-white mb-4">Important URLs</h2>
              <div className="space-y-4">
                <div>
                  <p className="text-slate-400 text-sm mb-2">Callback URL</p>
                  <code className="block bg-slate-800 px-4 py-3 rounded-lg text-emerald-400 text-sm overflow-x-auto">
                    {BACKEND_URL}{site.callback_path}
                  </code>
                </div>
                <div>
                  <p className="text-slate-400 text-sm mb-2">Site API Key</p>
                  <code className="block bg-slate-800 px-4 py-3 rounded-lg text-yellow-400 text-sm font-mono">
                    {site.site_api_key}
                  </code>
                </div>
              </div>
            </div>
          </div>
        )}
        
        {/* Integration Tab */}
        {activeTab === 'integration' && (
          <div className="space-y-6">
            <div className="bg-slate-900 rounded-2xl p-6 border border-slate-800">
              <div className="flex items-center gap-3 mb-4">
                <Code className="w-5 h-5 text-emerald-400" />
                <h2 className="text-lg font-bold text-white">Inject Script</h2>
              </div>
              <p className="text-slate-400 mb-4">
                Add this script tag to your website's deposit page. 
                It will automatically enhance the QRIS payment flow.
              </p>
              <CodeBlock
                title="HTML Script Tag"
                code={getInjectCode()}
              />
            </div>
            
            <div className="bg-slate-900 rounded-2xl p-6 border border-slate-800">
              <h2 className="text-lg font-bold text-white mb-4">Direct Script URL</h2>
              <p className="text-slate-400 mb-4">
                You can also load the script dynamically:
              </p>
              <code className="block bg-slate-800 px-4 py-3 rounded-lg text-cyan-400 text-sm overflow-x-auto">
                {BACKEND_URL}/api/sites/{id}/inject.js
              </code>
            </div>
          </div>
        )}
        
        {/* Bot Tab */}
        {activeTab === 'bot' && (
          <div className="space-y-6">
            <div className="bg-slate-900 rounded-2xl p-6 border border-slate-800">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <Bot className="w-5 h-5 text-emerald-400" />
                  <h2 className="text-lg font-bold text-white">Bot Status</h2>
                </div>
                <button
                  onClick={loadSite}
                  className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 text-slate-400 rounded-lg hover:text-white transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  Refresh
                </button>
              </div>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-slate-800 rounded-xl p-4">
                  <p className="text-slate-400 text-sm">Status</p>
                  <div className="mt-2">
                    <StatusBadge status={botStatus?.status || 'offline'} />
                  </div>
                </div>
                <div className="bg-slate-800 rounded-xl p-4">
                  <p className="text-slate-400 text-sm">Queue Length</p>
                  <p className="text-xl font-bold text-white mt-1">{botStatus?.queue_length || 0}</p>
                </div>
                <div className="bg-slate-800 rounded-xl p-4">
                  <p className="text-slate-400 text-sm">Concurrency Limit</p>
                  <p className="text-xl font-bold text-white mt-1">{botStatus?.config?.concurrency_limit || 2}</p>
                </div>
                <div className="bg-slate-800 rounded-xl p-4">
                  <p className="text-slate-400 text-sm">Retry Attempts</p>
                  <p className="text-xl font-bold text-white mt-1">{botStatus?.config?.retry_attempts || 6}</p>
                </div>
              </div>
              
              {botStatus?.error && (
                <div className="mt-4 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                  <p className="text-red-400 text-sm font-medium">Last Error</p>
                  <p className="text-red-300 text-sm mt-1">{botStatus.error}</p>
                </div>
              )}
            </div>
            
            <div className="bg-slate-900 rounded-2xl p-6 border border-slate-800">
              <h2 className="text-lg font-bold text-white mb-4">Panel Configuration</h2>
              <div>
                <p className="text-slate-400 text-sm mb-2">Panel URL</p>
                <code className="block bg-slate-800 px-4 py-3 rounded-lg text-white text-sm overflow-x-auto">
                  {site.panel_config?.url || 'Not configured'}
                </code>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default SiteDetail;
