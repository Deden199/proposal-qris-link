import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import StatusBadge from '../components/StatusBadge';
import { ordersApi } from '../api/orders';
import { sitesApi } from '../api/sites';
import { Search, Filter, ChevronLeft, ChevronRight } from 'lucide-react';

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [sites, setSites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 0 });
  
  const [filters, setFilters] = useState({
    site_id: '',
    status: '',
    search: ''
  });
  
  useEffect(() => {
    loadSites();
  }, []);
  
  useEffect(() => {
    loadOrders();
  }, [filters, pagination.page]);
  
  const loadSites = async () => {
    try {
      const result = await sitesApi.list();
      if (result.success) setSites(result.data);
    } catch (err) {
      console.error('Failed to load sites:', err);
    }
  };
  
  const loadOrders = async () => {
    setLoading(true);
    try {
      const params = {
        page: pagination.page,
        limit: pagination.limit
      };
      
      if (filters.site_id) params.site_id = filters.site_id;
      if (filters.status) params.status = filters.status;
      
      const result = await ordersApi.list(params);
      if (result.success) {
        setOrders(result.data.items);
        setPagination(prev => ({ ...prev, ...result.data.pagination }));
      }
    } catch (err) {
      console.error('Failed to load orders:', err);
    } finally {
      setLoading(false);
    }
  };
  
  const formatDate = (dateStr) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };
  
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('id-ID').format(amount);
  };
  
  const getSiteName = (siteId) => {
    const site = sites.find(s => s.id === siteId);
    return site?.name || siteId.slice(0, 8);
  };
  
  return (
    <Layout>
      <div className="space-y-6" data-testid="orders-page">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-white">Orders</h1>
          <p className="text-slate-400 mt-2">View and track all payment transactions</p>
        </div>
        
        {/* Filters */}
        <div className="flex flex-wrap gap-4 p-4 bg-slate-900 rounded-xl border border-slate-800">
          <div className="flex-1 min-w-[200px]">
            <select
              value={filters.site_id}
              onChange={(e) => {
                setFilters({ ...filters, site_id: e.target.value });
                setPagination(prev => ({ ...prev, page: 1 }));
              }}
              className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-white focus:border-emerald-500 outline-none"
            >
              <option value="">All Sites</option>
              {sites.map(site => (
                <option key={site.id} value={site.id}>{site.name}</option>
              ))}
            </select>
          </div>
          
          <div className="flex-1 min-w-[200px]">
            <select
              value={filters.status}
              onChange={(e) => {
                setFilters({ ...filters, status: e.target.value });
                setPagination(prev => ({ ...prev, page: 1 }));
              }}
              className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-white focus:border-emerald-500 outline-none"
            >
              <option value="">All Statuses</option>
              <option value="PENDING">Pending</option>
              <option value="PAID">Paid</option>
              <option value="APPROVED">Approved</option>
              <option value="FAILED">Failed</option>
              <option value="BOT_FAILED">Bot Failed</option>
              <option value="EXPIRED">Expired</option>
            </select>
          </div>
          
          <button
            onClick={() => {
              setFilters({ site_id: '', status: '', search: '' });
              setPagination(prev => ({ ...prev, page: 1 }));
            }}
            className="px-4 py-2.5 bg-slate-800 text-slate-400 rounded-lg hover:text-white transition-colors"
          >
            Clear
          </button>
        </div>
        
        {/* Table */}
        <div className="bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden">
          {loading ? (
            <div className="text-center py-16 text-slate-400">Loading orders...</div>
          ) : !orders.length ? (
            <div className="text-center py-16">
              <p className="text-slate-400">No orders found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-800">
                  <tr>
                    <th className="px-6 py-4 text-left text-slate-400 font-medium">Order ID</th>
                    <th className="px-6 py-4 text-left text-slate-400 font-medium">Site</th>
                    <th className="px-6 py-4 text-left text-slate-400 font-medium">Player ID</th>
                    <th className="px-6 py-4 text-right text-slate-400 font-medium">Amount</th>
                    <th className="px-6 py-4 text-center text-slate-400 font-medium">Status</th>
                    <th className="px-6 py-4 text-left text-slate-400 font-medium">Created</th>
                    <th className="px-6 py-4 text-left text-slate-400 font-medium"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-800/50 transition-colors">
                      <td className="px-6 py-4">
                        <span className="text-white font-mono text-sm">
                          {order.id.slice(0, 8)}...
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-slate-300">{getSiteName(order.site_id)}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-white">{order.player_id}</span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="text-white font-medium">
                          {formatCurrency(order.amount)}
                        </span>
                        <span className="text-slate-500 text-sm ml-1">IDR</span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <StatusBadge status={order.status} />
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-slate-400 text-sm">
                          {formatDate(order.created_at)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <Link
                          to={`/orders/${order.id}`}
                          className="text-emerald-400 hover:underline text-sm"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          
          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="flex items-center justify-between px-6 py-4 border-t border-slate-800">
              <p className="text-slate-400 text-sm">
                Showing {((pagination.page - 1) * pagination.limit) + 1} - {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}
                  disabled={pagination.page <= 1}
                  className="p-2 bg-slate-800 rounded-lg text-slate-400 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <span className="text-white px-3">
                  {pagination.page} / {pagination.pages}
                </span>
                <button
                  onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}
                  disabled={pagination.page >= pagination.pages}
                  className="p-2 bg-slate-800 rounded-lg text-slate-400 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default Orders;
