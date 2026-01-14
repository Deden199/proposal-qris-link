import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

const CodeBlock = ({ code, language = 'javascript', title }) => {
  const [copied, setCopied] = useState(false);
  
  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  
  return (
    <div className="bg-slate-950 rounded-xl border border-slate-800 overflow-hidden" data-testid="code-block">
      {title && (
        <div className="flex items-center justify-between px-4 py-3 bg-slate-900 border-b border-slate-800">
          <span className="text-sm font-medium text-slate-400">{title}</span>
          <button
            onClick={handleCopy}
            className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
          >
            {copied ? (
              <><Check className="w-4 h-4 text-emerald-400" /> Copied!</>
            ) : (
              <><Copy className="w-4 h-4" /> Copy</>
            )}
          </button>
        </div>
      )}
      <pre className="p-4 overflow-x-auto text-sm">
        <code className="text-slate-300">{code}</code>
      </pre>
    </div>
  );
};

export default CodeBlock;
