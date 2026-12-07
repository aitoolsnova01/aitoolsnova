/* Basic optional-storage preference helper for Google Consent Mode v2.
   This custom banner is NOT a Google-certified CMP and does not replace
   Google Privacy & Messaging / IAB TCF requirements where those apply.
   Optional analytics and advertising storage default to denied. */
(function () {
  'use strict';
  var KEY = 'atn_consent_v1';

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };

  function setDefault(state) {
    window.gtag('consent', 'default', {
      ad_storage: state,
      ad_user_data: state,
      ad_personalization: state,
      analytics_storage: state,
      functionality_storage: 'granted',
      security_storage: 'granted',
      personalization_storage: state,
      wait_for_update: 500
    });
  }

  function apply(state) {
    try { localStorage.setItem(KEY, state); } catch (e) {}
    window.gtag('consent', 'update', {
      ad_storage: state,
      ad_user_data: state,
      ad_personalization: state,
      analytics_storage: state,
      functionality_storage: 'granted',
      security_storage: 'granted',
      personalization_storage: state
    });
  }

  function render() {
    if (document.getElementById('atn-consent')) return;
    var bar = document.createElement('div');
    bar.id = 'atn-consent';
    bar.setAttribute('role', 'dialog');
    bar.setAttribute('aria-label', 'Optional cookie and advertising choices');
    bar.style.cssText =
      'position:fixed;left:0;right:0;bottom:0;z-index:99999;background:#0F172A;color:#F8FAFC;' +
      'padding:16px 20px;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:center;' +
      'font-size:.9rem;line-height:1.5;box-shadow:0 -2px 16px rgba(0,0,0,.25)';
    bar.innerHTML =
      '<span style="flex:1 1 320px;max-width:720px">Optional analytics and advertising storage are disabled until you choose. ' +
      'Accept enables optional storage; Reject keeps it disabled. ' +
      '<a href="/privacy-policy" style="color:#A5B4FC;text-decoration:underline">Privacy</a> · ' +
      '<a href="/cookie-policy" style="color:#A5B4FC;text-decoration:underline">Cookies</a></span>' +
      '<span style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button type="button" id="atn-reject" style="padding:9px 16px;border-radius:8px;border:1px solid #475569;' +
      'background:transparent;color:#F8FAFC;cursor:pointer;font-size:.9rem">Reject</button>' +
      '<button type="button" id="atn-accept" style="padding:9px 18px;border-radius:8px;border:0;' +
      'background:#6366F1;color:#fff;cursor:pointer;font-weight:600;font-size:.9rem">Accept</button>' +
      '</span>';
    document.body.appendChild(bar);
    document.getElementById('atn-accept').onclick = function () { apply('granted'); bar.remove(); };
    document.getElementById('atn-reject').onclick = function () { apply('denied'); bar.remove(); };
  }

  // Always expose this function, including when a previous choice exists.
  window.atnOpenCookieSettings = function () {
    try { localStorage.removeItem(KEY); } catch (e) {}
    setDefault('denied');
    var old = document.getElementById('atn-consent');
    if (old) old.remove();
    render();
  };

  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  if (saved === 'granted' || saved === 'denied') {
    setDefault(saved);
    return;
  }

  setDefault('denied');
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', render, { once: true });
  } else {
    render();
  }
})();
