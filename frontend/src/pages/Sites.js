import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import { sitesApi } from '../api/sites';
import { Globe, Plus, ExternalLink, Bot, Settings } from 'lucide-react';

const Sites = () => {
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    loadSites();
  }, []);
  
  const loadSites = async () => {
    try {
      const result = await sitesApi.list();
      if (result.success) {
        setSites(result.data);
      }
    } catch (err) {
      console.error('Failed to load sites:', err);
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <Layout>
      <div className="space-y-8" data-testid="sites-page">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-white">Sites</h1>
            <p className="text-slate-400 mt-2">Manage your domains and configurations</p>
          </div>
          <Link
            to="/sites/new"
            data-testid="add-site-btn"
            className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-emerald-500 to-cyan-500 text-white font-semibold rounded-xl hover:opacity-90 transition-opacity"
          >
            <Plus className="w-5 h-5" />
            Add Site
          </Link>
        </div>
        
        {/* Sites Grid */}
        {loading ? (
          <div className="text-center py-16 text-slate-400">Loading sites...</div>
        ) : !sites.length ? (
          <div className="bg-slate-900 rounded-2xl p-12 border border-slate-800 text-center">
            <div className="w-16 h-16 bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Globe className="w-8 h-8 text-slate-600" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">No Sites Yet</h3>
            <p className="text-slate-400 mb-6">Add your first site to start processing QRIS payments</p>
            <Link
              to="/sites/new"
              className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-500 text-white font-semibold rounded-lg hover:bg-emerald-600 transition-colors"
            >
              <Plus className="w-5 h-5" />
              Add Your First Site
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sites.map((site) => (
              <div
                key={site.id}
                className="bg-slate-900 rounded-2xl p-6 border border-slate-800 hover:border-slate-700 transition-colors"
              >
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-500 rounded-xl flex items-center justify-center">
                      <Globe className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h3 className="text-white font-bold">{site.name}</h3>
                      <p className="text-slate-400 text-sm">{site.domain}</p>
                    </div>
                  </div>
                  <StatusBadge status={site.status} />
                </div>
                
                {/* Stats */}
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div className="bg-slate-800 rounded-lg p-3">
                    <p className="text-slate-400 text-xs">Total Orders</p>
                    <p className="text-white text-lg font-bold">{site.total_orders}</p>
                  </div>
                  <div className="bg-slate-800 rounded-lg p-3">
                    <p className="text-slate-400 text-xs">Approved</p>
                    <p className="text-emerald-400 text-lg font-bold">{site.total_approved}</p>
                  </div>
                </div>
                
                {/* Bot Status */}
                <div className="flex items-center justify-between py-3 border-t border-slate-800 mb-4">
                  <div className="flex items-center gap-2">
                    <Bot className="w-4 h-4 text-slate-400" />
                    <span className="text-slate-400 text-sm">Bot Status</span>
                  </div>
                  <StatusBadge status={site.bot_status} />
                </div>
                
                {/* Actions */}
                <div className="flex gap-2">
                  <Link
                    to={`/sites/${site.id}`}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 transition-colors"
                  >
                    <Settings className="w-4 h-4" />
                    Manage
                  </Link>
                  <a
                    href={`https://${site.domain}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-slate-800 text-slate-400 rounded-lg hover:bg-slate-700 hover:text-white transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
};

export default Sites;
