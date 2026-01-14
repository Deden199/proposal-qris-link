import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import { statsApi } from '../api/stats';
import { useAuth } from '../context/AuthContext';
import {
  Receipt,
  CheckCircle,
  XCircle,
  Clock,
  TrendingUp,
  Globe,
  ArrowRight
} from 'lucide-react';

const Dashboard = () => {
  const { tenant } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    loadStats();
  }, []);
  
  const loadStats = async () => {
    try {
      const result = await statsApi.getOverview();
      if (result.success) {
        setStats(result.data);
      }
    } catch (err) {
      console.error('Failed to load stats:', err);
    } finally {
      setLoading(false);
    }
  };
  
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };
  
  return (
    <Layout>
      <div className="space-y-8" data-testid="dashboard-page">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-white">Dashboard</h1>
          <p className="text-slate-400 mt-2">Welcome back, {tenant?.name}</p>
        </div>
        
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard
            title="Today's Orders"
            value={loading ? '...' : stats?.today?.orders || 0}
            subtitle="Total transactions"
            icon={Receipt}
            color="blue"
          />
          <StatCard
            title="Approved"
            value={loading ? '...' : stats?.today?.approved || 0}
            subtitle="Successfully processed"
            icon={CheckCircle}
            color="emerald"
          />
          <StatCard
            title="Failed"
            value={loading ? '...' : stats?.today?.failed || 0}
            subtitle="Requires attention"
            icon={XCircle}
            color="red"
          />
          <StatCard
            title="Pending"
            value={loading ? '...' : stats?.today?.pending || 0}
            subtitle="Awaiting payment"
            icon={Clock}
            color="orange"
          />
        </div>
        
        {/* Volume & Week Stats */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-slate-900 rounded-2xl p-6 border border-slate-800">
            <h2 className="text-xl font-bold text-white mb-6">Today's Performance</h2>
            <div className="grid grid-cols-2 gap-6">
              <div>
                <p className="text-slate-400 text-sm">Volume Approved</p>
                <p className="text-3xl font-bold text-emerald-400 mt-2">
                  {loading ? '...' : formatCurrency(stats?.today?.volume || 0)}
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-sm">Success Rate</p>
                <p className="text-3xl font-bold text-white mt-2">
                  {loading || !stats?.today?.orders ? '0%' : 
                    `${Math.round((stats.today.approved / stats.today.orders) * 100)}%`
                  }
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-sm">Week Orders</p>
                <p className="text-2xl font-bold text-white mt-2">
                  {loading ? '...' : stats?.week?.orders || 0}
                </p>
              </div>
              <div>
                <p className="text-slate-400 text-sm">Week Approved</p>
                <p className="text-2xl font-bold text-emerald-400 mt-2">
                  {loading ? '...' : stats?.week?.approved || 0}
                </p>
              </div>
            </div>
          </div>
          
          {/* Quick Actions */}
          <div className="bg-slate-900 rounded-2xl p-6 border border-slate-800">
            <h2 className="text-xl font-bold text-white mb-6">Quick Actions</h2>
            <div className="space-y-3">
              <Link
                to="/sites/new"
                className="flex items-center justify-between p-4 bg-slate-800 rounded-xl hover:bg-slate-700 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Globe className="w-5 h-5 text-emerald-400" />
                  <span className="text-white font-medium">Add New Site</span>
                </div>
                <ArrowRight className="w-5 h-5 text-slate-400" />
              </Link>
              <Link
                to="/orders"
                className="flex items-center justify-between p-4 bg-slate-800 rounded-xl hover:bg-slate-700 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Receipt className="w-5 h-5 text-blue-400" />
                  <span className="text-white font-medium">View Orders</span>
                </div>
                <ArrowRight className="w-5 h-5 text-slate-400" />
              </Link>
            </div>
          </div>
        </div>
        
        {/* Sites List */}
        <div className="bg-slate-900 rounded-2xl p-6 border border-slate-800">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-white">Sites Overview</h2>
            <Link to="/sites" className="text-emerald-400 hover:underline text-sm">
              View All
            </Link>
          </div>
          
          {loading ? (
            <div className="text-center py-8 text-slate-400">Loading...</div>
          ) : !stats?.sites?.length ? (
            <div className="text-center py-8">
              <p className="text-slate-400">No sites configured yet</p>
              <Link
                to="/sites/new"
                className="inline-block mt-4 px-6 py-2 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 transition-colors"
              >
                Add Your First Site
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="text-left border-b border-slate-800">
                    <th className="pb-4 text-slate-400 font-medium">Site</th>
                    <th className="pb-4 text-slate-400 font-medium">Domain</th>
                    <th className="pb-4 text-slate-400 font-medium">Orders Today</th>
                    <th className="pb-4 text-slate-400 font-medium">Bot Status</th>
                    <th className="pb-4 text-slate-400 font-medium"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {stats.sites.map((site) => (
                    <tr key={site.id} className="hover:bg-slate-800/50">
                      <td className="py-4">
                        <span className="text-white font-medium">{site.name}</span>
                      </td>
                      <td className="py-4">
                        <span className="text-slate-400">{site.domain}</span>
                      </td>
                      <td className="py-4">
                        <span className="text-white">{site.orders_today}</span>
                      </td>
                      <td className="py-4">
                        <StatusBadge status={site.bot_status} />
                      </td>
                      <td className="py-4">
                        <Link
                          to={`/sites/${site.id}`}
                          className="text-emerald-400 hover:underline text-sm"
                        >
                          Manage
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default Dashboard;
