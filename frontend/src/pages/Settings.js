import React from 'react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { User, Key, Shield } from 'lucide-react';

const Settings = () => {
  const { tenant } = useAuth();
  
  return (
    <Layout>
      <div className="space-y-8" data-testid="settings-page">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-white">Settings</h1>
          <p className="text-slate-400 mt-2">Manage your account settings</p>
        </div>
        
        {/* Profile */}
        <div className="bg-slate-900 rounded-2xl p-6 border border-slate-800">
          <div className="flex items-center gap-3 mb-6">
            <User className="w-5 h-5 text-emerald-400" />
            <h2 className="text-lg font-bold text-white">Profile</h2>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm text-slate-400 mb-2">Name</label>
              <p className="text-white text-lg">{tenant?.name}</p>
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-2">Email</label>
              <p className="text-white text-lg">{tenant?.email}</p>
            </div>
            <div>
              <label className="block text-sm text-slate-400 mb-2">Account Created</label>
              <p className="text-white">
                {tenant?.created_at ? new Date(tenant.created_at).toLocaleDateString() : '-'}
              </p>
            </div>
          </div>
        </div>
        
        {/* API Key */}
        <div className="bg-slate-900 rounded-2xl p-6 border border-slate-800">
          <div className="flex items-center gap-3 mb-6">
            <Key className="w-5 h-5 text-yellow-400" />
            <h2 className="text-lg font-bold text-white">API Key</h2>
          </div>
          
          <div>
            <label className="block text-sm text-slate-400 mb-2">Tenant API Key</label>
            <code className="block bg-slate-800 px-4 py-3 rounded-lg text-yellow-400 font-mono">
              {tenant?.api_key}
            </code>
            <p className="text-slate-500 text-sm mt-2">
              Use this key for API authentication (not for inject scripts)
            </p>
          </div>
        </div>
        
        {/* Limits */}
        <div className="bg-slate-900 rounded-2xl p-6 border border-slate-800">
          <div className="flex items-center gap-3 mb-6">
            <Shield className="w-5 h-5 text-blue-400" />
            <h2 className="text-lg font-bold text-white">Account Limits</h2>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-slate-800 rounded-xl p-4">
              <p className="text-slate-400 text-sm">Max Sites</p>
              <p className="text-2xl font-bold text-white mt-1">
                {tenant?.settings?.max_sites || 10}
              </p>
            </div>
            <div className="bg-slate-800 rounded-xl p-4">
              <p className="text-slate-400 text-sm">Max Concurrent Bots</p>
              <p className="text-2xl font-bold text-white mt-1">
                {tenant?.settings?.max_concurrent_bots || 5}
              </p>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Settings;
