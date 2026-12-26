// Al Ghadeer Installments — Shared Supabase Client & Helpers
(function () {
  const cfg = window.AG_CONFIG || {};
  const sb = (window.supabase && window.supabase.createClient && cfg.SUPABASE_URL && cfg.SUPABASE_PUBLISHABLE_KEY)
    ? window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY)
    : null;

  const DEFAULT_SETTINGS = {
    store_name: 'Al Ghadeer Installments',
    logo_text: 'AG',
    tagline: 'Easy Monthly Plans • All Pakistan',
    phone: '923287892826',
    email: 'info.alghadeer@yahoo.com',
    address: 'Chowk Azam, District Layyah, Punjab, Pakistan',
    hero_title: 'Buy Today, Pay in Easy Monthly Installments',
    hero_subtitle: 'Smartphones, laptops, home appliances, bikes, and solar systems across Pakistan with verified KYC approval and fixed monthly schedules.',
    min_advance_pct: 20,
    default_markup_pct: 20,
    tenures: [3, 6, 9, 12],
    accent_color: '#1d4ed8',
    payment_instructions: 'JazzCash / EasyPaisa: 0328-7892826 (Al Ghadeer Digital Services)',
    cities: [
      { name: 'Chowk Azam', fee: 0 },
      { name: 'Layyah', fee: 0 },
      { name: 'Multan', fee: 500 },
      { name: 'Lahore', fee: 800 },
      { name: 'Faisalabad', fee: 700 },
      { name: 'Rawalpindi', fee: 800 },
      { name: 'Islamabad', fee: 800 },
      { name: 'Karachi', fee: 1200 },
      { name: 'Peshawar', fee: 1000 },
      { name: 'Quetta', fee: 1500 }
    ]
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtPkr(n) {
    const val = Math.round(Number(n) || 0);
    return 'Rs. ' + val.toLocaleString('en-PK');
  }

  function fmtDate(d) {
    if (!d) return '—';
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return String(d);
    return dt.toLocaleDateString('en-PK', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function calcPlan(price, advancePct, markupPct, months) {
    const cash = Math.max(0, Number(price) || 0);
    const advPct = Math.min(90, Math.max(0, Number(advancePct) || 0));
    const mkPct = Math.max(0, Number(markupPct) || 0);
    const ten = Math.max(1, parseInt(months, 10) || 6);
    const advanceAmt = Math.round((cash * advPct) / 100);
    const principal = Math.max(0, cash - advanceAmt);
    const markupAmt = Math.round((principal * mkPct) / 100);
    const remainingTotal = principal + markupAmt;
    const monthly = Math.round(remainingTotal / ten);
    const totalPayable = advanceAmt + remainingTotal;
    return { cash, advancePct: advPct, markupPct: mkPct, months: ten, advanceAmt, principal, markupAmt, remainingTotal, monthly, totalPayable };
  }

  let toastTimer = null;
  function toast(msg, type = 'dark') {
    let el = document.getElementById('agToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'agToast';
      el.className = 'fixed bottom-5 right-5 z-[9999] px-4 py-2.5 rounded-lg text-xs font-medium shadow-lg transition-all duration-200 max-w-sm';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.backgroundColor = type === 'error' ? '#991b1b' : type === 'success' ? '#166534' : '#111827';
    el.style.color = '#ffffff';
    el.style.opacity = '1';
    el.style.transform = 'translateY(0)';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
    }, 3200);
  }

  function compressImage(file, maxDim = 1000, quality = 0.84) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read file'));
      reader.onload = (ev) => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file'));
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          canvas.toBlob((blob) => resolve({ blob, dataUrl }), 'image/jpeg', quality);
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function uploadPrivateDoc(bucket, userId, file, prefix) {
    if (!sb) throw new Error('Supabase not configured');
    const { blob } = await compressImage(file, 1280, 0.86);
    const filePath = `${userId}/${prefix}_${Date.now()}.jpg`;
    const { error } = await sb.storage.from(bucket).upload(filePath, blob, {
      contentType: 'image/jpeg',
      upsert: true
    });
    if (error) throw error;
    return filePath;
  }

  async function getSignedDocUrl(bucket, path, expiresInSec = 3600) {
    if (!sb || !path) return '';
    const { data, error } = await sb.storage.from(bucket).createSignedUrl(path, expiresInSec);
    if (error) {
      console.error('Signed URL error:', error);
      return '';
    }
    return data?.signedUrl || '';
  }

  async function loadSettings() {
    if (!sb) return { ...DEFAULT_SETTINGS };
    try {
      const { data, error } = await sb.from('store_settings').select('*').eq('id', 1).maybeSingle();
      if (error || !data) return { ...DEFAULT_SETTINGS };
      return Object.assign({}, DEFAULT_SETTINGS, data);
    } catch (e) {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function applyBranding(settings) {
    const s = settings || DEFAULT_SETTINGS;
    if (s.accent_color && /^#[0-9a-fA-F]{6}$/.test(s.accent_color)) {
      document.documentElement.style.setProperty('--accent', s.accent_color);
      document.documentElement.style.setProperty('--accent-hover', s.accent_color);
    }
    document.querySelectorAll('[data-store-name]').forEach((el) => { el.textContent = s.store_name; });
    document.querySelectorAll('[data-logo-text]').forEach((el) => { el.textContent = (s.logo_text || 'AG').toUpperCase().slice(0, 3); });
    document.querySelectorAll('[data-store-tagline]').forEach((el) => { el.textContent = s.tagline; });
    document.querySelectorAll('[data-store-address]').forEach((el) => { el.textContent = s.address; });
    document.querySelectorAll('[data-store-phone]').forEach((el) => { el.textContent = s.phone; });
    document.querySelectorAll('[data-store-email]').forEach((el) => { el.textContent = s.email; });
    document.querySelectorAll('[data-payment-info]').forEach((el) => { el.textContent = s.payment_instructions || DEFAULT_SETTINGS.payment_instructions; });
  }

  async function getSession() {
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data?.session || null;
  }

  async function getProfile(userId) {
    if (!sb || !userId) return null;
    const { data } = await sb.from('profiles').select('*').eq('id', userId).maybeSingle();
    return data || null;
  }

  function statusBadge(status) {
    const st = String(status || 'pending').toLowerCase();
    if (st === 'approved' || st === 'paid' || st === 'completed') return `<span class="badge badge-approved">${esc(status)}</span>`;
    if (st === 'under_review' || st === 'pending_verification' || st === 'active') return `<span class="badge badge-review">${esc(status.replace(/_/g, ' '))}</span>`;
    if (st === 'rejected' || st === 'cancelled' || st === 'overdue') return `<span class="badge badge-rejected">${esc(status)}</span>`;
    if (st === 'pending' || st === 'unpaid') return `<span class="badge badge-pending">${esc(status)}</span>`;
    return `<span class="badge badge-neutral">${esc(status)}</span>`;
  }

  function isOverdue(schedule) {
    if (!schedule || schedule.status === 'paid') return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(schedule.due_date + 'T00:00:00');
    return due < today;
  }

  function cleanWaPhone(phone) {
    let digits = String(phone || '').replace(/\D/g, '');
    if (digits.startsWith('03')) digits = '92' + digits.slice(1);
    return digits;
  }

  window.AG = {
    sb,
    cfg,
    DEFAULT_SETTINGS,
    esc,
    fmtPkr,
    fmtDate,
    calcPlan,
    toast,
    compressImage,
    uploadPrivateDoc,
    getSignedDocUrl,
    loadSettings,
    applyBranding,
    getSession,
    getProfile,
    statusBadge,
    isOverdue,
    cleanWaPhone
  };
})();
