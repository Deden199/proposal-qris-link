import React from 'react';

const StatusBadge = ({ status }) => {
  const statusConfig = {
    // Order statuses
    CREATED: { bg: 'bg-slate-500/20', text: 'text-slate-400', label: 'Created' },
    PENDING: { bg: 'bg-yellow-500/20', text: 'text-yellow-400', label: 'Pending' },
    PAID: { bg: 'bg-blue-500/20', text: 'text-blue-400', label: 'Paid' },
    APPROVED: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', label: 'Approved' },
    FAILED: { bg: 'bg-red-500/20', text: 'text-red-400', label: 'Failed' },
    EXPIRED: { bg: 'bg-slate-500/20', text: 'text-slate-400', label: 'Expired' },
    BOT_FAILED: { bg: 'bg-orange-500/20', text: 'text-orange-400', label: 'Bot Failed' },
    
    // Bot statuses
    online: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', label: 'Online' },
    offline: { bg: 'bg-slate-500/20', text: 'text-slate-400', label: 'Offline' },
    error: { bg: 'bg-red-500/20', text: 'text-red-400', label: 'Error' },
    relogin_required: { bg: 'bg-orange-500/20', text: 'text-orange-400', label: 'Relogin Required' },
    
    // Site statuses
    active: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', label: 'Active' },
    inactive: { bg: 'bg-slate-500/20', text: 'text-slate-400', label: 'Inactive' },
    deleted: { bg: 'bg-red-500/20', text: 'text-red-400', label: 'Deleted' },
  };
  
  const config = statusConfig[status] || { bg: 'bg-slate-500/20', text: 'text-slate-400', label: status };
  
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${config.bg} ${config.text}`}>
      {config.label}
    </span>
  );
};

export default StatusBadge;
