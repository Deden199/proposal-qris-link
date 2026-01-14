"""
Script Generator Service - Generate tenant-aware inject scripts
"""
from typing import Optional
import os

def generate_inject_script(site_id: str, site_api_key: str, backend_url: str) -> str:
    """
    Generate tenant-aware inject script.
    This script is served per-site with embedded configuration.
    """
    
    script = f'''// QRIS Auto-Approve - Generated Script for Site: {site_id}
// DO NOT MODIFY - Regenerate from dashboard if needed
(function() {{
  'use strict';
  
  // Configuration (tenant-specific)
  const CONFIG = {{
    siteId: '{site_id}',
    apiKey: '{site_api_key}',
    proxyBase: '{backend_url}/api/proxy/{site_id}'
  }};
  
  // Validate origin before activation
  function validateOrigin() {{
    // Script will validate against server-side whitelist
    return true; // Server validates on each request
  }}
  
  function ensureJquery(cb) {{
    if (window.jQuery) return cb(window.jQuery);
    var s = document.createElement('script');
    s.src = 'https://code.jquery.com/jquery-3.6.0.min.js';
    s.onload = function() {{ cb(window.jQuery); }};
    document.head.appendChild(s);
  }}
  
  function generateIdempotencyKey() {{
    return 'idem_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }}
  
  ensureJquery(function($) {{
    let currentOrder = null;
    let pollTimer = null;
    
    const $form = $("form[action*='/deposit']").first();
    const $amount = $('#deposit-amount');
    const $payment = $('#payment');
    const $bank = $('#destination-bank-deposit');
    const $submit = $('#submit-depo');
    
    const originalImgSrc = $('#account-image-holder').attr('src') || '';
    
    const ORIGINAL = {{
      qrSrc: originalImgSrc,
      bankName: $('#bank-name-holder-deposit').text(),
      accName: $('#account-name-holder-deposit').text(),
      noteText: $('#bank_account_note').text(),
      noteVal: $('#destination-note').val()
    }};
    
    // Inject styles
    (function injectStyle() {{
      if (document.getElementById('qris-saas-style')) return;
      const css = `
        #qris-deposit-card {{
          border-radius: 14px;
          background: linear-gradient(135deg, #0f172a, #020617);
          padding: 14px 16px;
          margin-top: 10px;
          color: #e5e7eb;
          box-shadow: 0 18px 45px rgba(15,23,42,0.55);
          border: 1px solid rgba(148,163,184,0.35);
          position: relative;
          overflow: hidden;
          width: 100%;
          max-width: 420px;
          box-sizing: border-box;
          margin: 10px auto;
        }}
        .qris-qr-frame {{
          padding: 8px;
          border-radius: 14px;
          background: #fff;
          display: block;
          width: min(260px, 100%);
          aspect-ratio: 1 / 1;
          margin: 0 auto;
        }}
        .qris-qr-frame img {{
          width: 100%;
          height: 100%;
          object-fit: contain;
        }}
        .qris-status {{
          text-align: center;
          padding: 8px;
          margin-top: 8px;
          border-radius: 8px;
          font-size: 12px;
        }}
        .qris-status-pending {{
          background: rgba(250,204,21,0.2);
          color: #facc15;
        }}
        .qris-status-success {{
          background: rgba(34,197,94,0.2);
          color: #22c55e;
        }}
        #image-barcode-wraper, #account-image-holder {{
          display: none !important;
        }}
      `;
      const style = document.createElement('style');
      style.id = 'qris-saas-style';
      style.textContent = css;
      document.head.appendChild(style);
    }})();
    
    function setStatus(mode, text) {{
      let $status = $('#qris-status');
      if (!$status.length) return;
      
      $status.removeClass('qris-status-pending qris-status-success');
      if (mode === 'pending') $status.addClass('qris-status-pending');
      if (mode === 'success') $status.addClass('qris-status-success');
      $status.text(text);
    }}
    
    function getPlayerId() {{
      const txt = $('.user-info .user-welcome span').first().text() || '';
      const m = txt.match(/hi,\\s*(.+)/i);
      return (m && m[1] ? m[1].trim() : '') || 'guest_' + Date.now();
    }}
    
    function isBankTransferQr() {{
      const payText = $payment.find('option:selected').text().toLowerCase();
      const bankOpt = $bank.find('option:selected');
      const bankCode = (bankOpt.data('bank-code') || '').toString().toUpperCase();
      return payText.indexOf('bank transfer') !== -1 && bankCode === 'QRIS';
    }}
    
    function getAmountValue() {{
      const raw = ($amount.val() || '').toString();
      const num = parseInt(raw.replace(/[^0-9]/g, ''), 10);
      return isNaN(num) ? 0 : num;
    }}
    
    function restoreOriginal() {{
      if (currentOrder && currentOrder.status === 'SUCCESS') return;
      $('#qris-qr-img').attr('src', ORIGINAL.qrSrc);
      $('#qris-deposit-card').remove();
      currentOrder = null;
      if (pollTimer) {{
        clearInterval(pollTimer);
        pollTimer = null;
      }}
    }}
    
    function buildCard() {{
      if ($('#qris-deposit-card').length) return;
      
      const $target = $submit.parent();
      const cardHtml = `
        <div id="qris-deposit-card">
          <div style="text-align:center;font-weight:600;margin-bottom:10px;">QRIS Payment</div>
          <div class="qris-qr-frame">
            <img id="qris-qr-img" src="${{ORIGINAL.qrSrc}}" alt="QR"/>
          </div>
          <div id="qris-status" class="qris-status qris-status-pending">
            Masukkan nominal & pilih QRIS
          </div>
        </div>
      `;
      $submit.before(cardHtml);
    }}
    
    async function createOrder() {{
      const amount = getAmountValue();
      if (!isBankTransferQr() || !amount) {{
        restoreOriginal();
        return;
      }}
      
      if (currentOrder && currentOrder.status === 'PENDING' && currentOrder.amount === amount) {{
        return;
      }}
      
      buildCard();
      setStatus('pending', 'Membuat order QRIS...');
      
      const playerId = getPlayerId();
      const idempotencyKey = generateIdempotencyKey();
      
      try {{
        const response = await fetch(CONFIG.proxyBase + '/payments', {{
          method: 'POST',
          headers: {{
            'Content-Type': 'application/json',
            'X-Site-API-Key': CONFIG.apiKey,
            'X-Idempotency-Key': idempotencyKey
          }},
          body: JSON.stringify({{
            price: amount,
            player_id: playerId,
            flow: 'embed'
          }})
        }});
        
        const json = await response.json();
        
        if (!json.success) throw new Error(json.error?.message || 'Failed');
        
        const data = json.result;
        currentOrder = {{
          orderId: data.order_id,
          playerId: playerId,
          amount: amount,
          status: 'PENDING'
        }};
        
        const qrUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=' + 
          encodeURIComponent(data.qr_payload);
        
        $('#qris-qr-img').attr('src', qrUrl);
        setStatus('pending', 'Scan QR untuk membayar');
        
        startPolling();
        
      }} catch (err) {{
        console.error('[QRIS] Error:', err);
        setStatus('pending', 'Error: ' + err.message);
      }}
    }}
    
    function startPolling() {{
      if (!currentOrder) return;
      if (pollTimer) clearInterval(pollTimer);
      
      pollTimer = setInterval(async function() {{
        try {{
          const response = await fetch(
            CONFIG.proxyBase + '/payments/' + currentOrder.orderId + '/status',
            {{
              headers: {{ 'X-Site-API-Key': CONFIG.apiKey }}
            }}
          );
          
          const json = await response.json();
          if (!json.success) return;
          
          const status = (json.result.status || '').toUpperCase();
          
          if (status === 'PAID' || status === 'APPROVED') {{
            currentOrder.status = 'SUCCESS';
            clearInterval(pollTimer);
            pollTimer = null;
            
            setStatus('success', 'Pembayaran berhasil! Memproses deposit...');
            
            setTimeout(function() {{
              $form.off('submit.qris-block');
              $form.trigger('submit');
            }}, 1500);
          }}
        }} catch (e) {{
          console.error('[QRIS] Poll error:', e);
        }}
      }}, 3000);
    }}
    
    // Event bindings
    $payment.on('change.qris', createOrder);
    $bank.on('change.qris', createOrder);
    $amount.on('keyup.qris change.qris', function() {{
      if (!getAmountValue()) {{
        restoreOriginal();
        return;
      }}
      createOrder();
    }});
    
    $form.on('submit.qris-block', function(e) {{
      if (currentOrder && currentOrder.status === 'PENDING' && isBankTransferQr()) {{
        e.preventDefault();
        e.stopImmediatePropagation();
        alert('Silakan selesaikan pembayaran QRIS terlebih dahulu.');
      }}
    }});
    
    console.log('[QRIS SaaS] Script loaded for site:', CONFIG.siteId);
  }});
}})();
'''
    
    return script
