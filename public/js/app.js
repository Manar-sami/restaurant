// ============================================================
// Restaurant Voice AI - Customer Interface
// ============================================================

// ============ State ============
let currentOrder = [];
let isRecording = false;
let recognition = null;
let settings = { currency: 'شيكل' };
let allMenu = [];
let allCategories = [];
let pendingFinalize = false;

// ============ DOM ============
const $ = (id) => document.getElementById(id);
const chatBox = $('chatBox');
const micBtn = $('micBtn');
const stopBtn = $('stopBtn');
const sendBtn = $('sendBtn');
const textInput = $('textInput');
const statusEl = $('statusText');

// ============ Customer Info ============
const CUSTOMER_KEY = 'restaurant_customer';

function getCustomer() {
  try { return JSON.parse(localStorage.getItem(CUSTOMER_KEY) || '{}'); }
  catch { return {}; }
}
function saveCustomer(c) { localStorage.setItem(CUSTOMER_KEY, JSON.stringify(c)); }
function hasCustomerInfo() {
  const c = getCustomer();
  return !!(c.phone && c.phone.trim() && c.address && c.address.trim());
}

// ============================================================
// 1) Load Site
// ============================================================

async function loadSite() {
  try {
    const response = await fetch('/api/settings');

    if (!response.ok) {
      throw new Error('فشل تحميل الإعدادات');
    }

    settings = await response.json();


    if ($('brandName')) {
      $('brandName').textContent = settings.restaurantName || 'مطعم الشام';
    }


    if ($('brandTag')) {
      $('brandTag').textContent = settings.tagline || '';
    }

    
    if ($('aboutText')) {
      $('aboutText').textContent = settings.about || '';
    }

  
    if ($('aboutInfo')) {
      $('aboutInfo').innerHTML = `
        <div>📞 ${settings.phone || ''}</div>
        <div>📍 ${settings.address || ''}</div>
        <div>🕐 ${settings.hours || ''}</div>
      `;
    }

  } catch (e) {
    console.warn('خطأ في تحميل إعدادات الموقع:', e);
  }


  if (typeof loadMenuAndCategories === 'function') {
    loadMenuAndCategories(settings?.currency || 'شيكل');
  } else {
    console.warn('الدالة loadMenuAndCategories غير معرّفة');
  }
}



// ============================================================
// 2) Render Menu by Categories
// ============================================================

// ============================================================
// 3) Speech Recognition
// ============================================================
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

function initRecognition() {
  if (!SpeechRecognition) return null;
  const r = new SpeechRecognition();
  r.lang = 'ar-SA';
  r.continuous = false;
  r.interimResults = true;
  r.maxAlternatives = 1;
  return r;
}

function setStatus(text, type) {
  statusEl.textContent = text;
  statusEl.className = 'status ' + type;
}

function startRecording() {
  if (!SpeechRecognition) {
    alert('متصفحك لا يدعم التسجيل. استخدم Google Chrome أو Edge.');
    return;
  }

  recognition = initRecognition();
  let finalText = '';

  recognition.onstart = () => {
    isRecording = true;
    micBtn.classList.add('active');
    stopBtn.classList.remove('hidden');
    setStatus('🎤 أستمع إليك...', 'recording');
  };

  recognition.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const t = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalText += t;
      else interim += t;
    }
    const preview = document.querySelector('.msg.live');
    if (preview) preview.remove();
    if (interim || finalText) {
      const div = document.createElement('div');
      div.className = 'msg user live';
      div.textContent = (finalText + interim).trim();
      chatBox.appendChild(div);
      chatBox.scrollTop = chatBox.scrollHeight;
    }
  };

  recognition.onerror = (event) => {
    console.warn('Speech error:', event.error);
    setStatus('تعذّر التسجيل', 'idle');
    stopRecordingUI();
  };

  recognition.onend = () => {
    stopRecordingUI();
    const text = finalText.trim();
    document.querySelector('.msg.live')?.remove();
    if (text) handleUserMessage(text);
    else setStatus('جاهز للاستماع', 'idle');
  };

  recognition.start();
}

function stopRecordingUI() {
  isRecording = false;
  micBtn.classList.remove('active');
  stopBtn.classList.add('hidden');
}

function stopRecording() {
  if (recognition && isRecording) recognition.stop();
}

micBtn.addEventListener('click', () => {
  if (isRecording) stopRecording();
  else startRecording();
});
stopBtn.addEventListener('click', stopRecording);


// ============================================================
// 4) Text to Speech
// ============================================================
let ttsVoice = null;

function loadVoices() {
  const voices = speechSynthesis.getVoices();
  ttsVoice = voices.find(v => v.lang && v.lang.startsWith('ar')) || null;
}

if ('speechSynthesis' in window) {
  loadVoices();
  speechSynthesis.onvoiceschanged = loadVoices;
}

function speak(text) {
  if (!('speechSynthesis' in window) || !text) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ar-SA';
  u.rate = 1.05;
  u.pitch = 1;
  if (ttsVoice) u.voice = ttsVoice;
  speechSynthesis.speak(u);
}

// ============================================================
// 5) Send Message
// ============================================================
const FINALIZE_REGEX = /(تم|سلم|خلص|جاهز|أكد|انتهيت|هذا كل شي)/i;

async function handleUserMessage(text) {
  if (!text.trim()) return;

  if (FINALIZE_REGEX.test(text) && currentOrder.length && !hasCustomerInfo()) {
    pendingFinalize = true;
    addMessage(text, 'user');
    openCustomerModal();
    return;
  }

  addMessage(text, 'user');
  setStatus('🤔 شامي يفكر...', 'thinking');

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: text,
        order: currentOrder,
        customer: getCustomer()
      })
    });

    const data = await response.json();

    addMessage(data.reply || 'عذراً.', 'bot');
    speak(data.reply || '');

    if (Array.isArray(data.order)) {
      currentOrder = data.order;
      renderCart();
    }

    if (data.requiresInfo) {
      pendingFinalize = true;
      setTimeout(openCustomerModal, 500);
      return;
    }

    if (data.finalized && currentOrder.length) {
      setStatus('✅ تم تسليم طلبك!', 'idle');
      setTimeout(() => {
        currentOrder = [];
        renderCart();
      }, 4000);
    } else {
      setStatus('جاهز للاستماع', 'idle');
    }
  } catch (error) {
    console.error(error);
    addMessage('حدث خطأ في الاتصال.', 'bot');
    setStatus('خطأ في الاتصال', 'idle');
  }
}

function addMessage(text, who) {
  const div = document.createElement('div');
  div.className = 'msg ' + who;
  div.innerHTML = String(text).replace(/\n/g, '<br>');
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
}

// ============================================================
// 6) Cart
// ============================================================
function renderCart() {
  const list = $('cartList');

  if (!currentOrder.length) {
    list.innerHTML = '<li class="empty">لا يوجد طلب بعد</li>';
    $('cartTotal').textContent = '0 ' + (settings.currency || 'شيكل');
    return;
  }

  list.innerHTML = currentOrder.map(item => `
    <li>
      <div class="item-info">
        <strong>${item.name}${item.variant ? ` <span style="font-size:11px;color:#b8860b">(${item.variant})</span>` : ''}</strong>
        <span>${item.qty} × ${item.price} ${settings.currency || 'شيكل'}${item.notes ? ` — ${item.notes}` : ''}</span>
      </div>
      <span class="item-price">${item.qty * item.price} ${settings.currency || 'شيكل'}</span>
    </li>
  `).join('');

  const total = currentOrder.reduce((sum, i) => sum + i.qty * i.price, 0);
  $('cartTotal').textContent = total + ' ' + (settings.currency || 'شيكل');
}

// ============================================================
// 7) Buttons
// ============================================================
sendBtn.addEventListener('click', () => {
  const text = textInput.value.trim();
  if (!text) return;
  textInput.value = '';
  handleUserMessage(text);
});

textInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') sendBtn.click();
});

document.querySelectorAll('.quick').forEach(btn => {
  btn.addEventListener('click', () => handleUserMessage(btn.dataset.quick));
});

$('finalizeBtn').addEventListener('click', () => {
  if (!currentOrder.length) {
    addMessage('ما في طلب بعد 😅', 'bot');
    return;
  }
  if (!hasCustomerInfo()) {
    pendingFinalize = true;
    openCustomerModal();
    return;
  }
  handleUserMessage('تم، سلم الأوردر');
});

// ============================================================
// 8) Customer Modal
// ============================================================
function openCustomerModal() {
  const c = getCustomer();
  $('custName').value = c.name || '';
  $('custPhone').value = c.phone || '';
  $('custAddress').value = c.address || '';
  $('custNotes').value = c.notes || '';
  $('modalError').classList.add('hidden');
  $('customerModal').classList.remove('hidden');
}

$('modalCancel').onclick = () => {
  $('customerModal').classList.add('hidden');
  pendingFinalize = false;
  setStatus('جاهز للاستماع', 'idle');
};

$('modalConfirm').onclick = () => {
  const name = $('custName').value.trim();
  const phone = $('custPhone').value.trim();
  const address = $('custAddress').value.trim();
  const notes = $('custNotes').value.trim();

  if (!phone) { showModalError('رقم الهاتف مطلوب'); return; }
  if (!/^[0-9+\-\s]{7,}$/.test(phone)) { showModalError('رقم الهاتف غير صحيح'); return; }
  if (!address || address.length < 5) { showModalError('العنوان مطلوب'); return; }

  saveCustomer({ name, phone, address, notes });
  $('customerModal').classList.add('hidden');

  if (pendingFinalize) {
    pendingFinalize = false;
    handleUserMessage('تم، سلم الأوردر');
  }
};

function showModalError(message) {
  $('modalError').textContent = message;
  $('modalError').classList.remove('hidden');
}


// ============================================================
// 10) Init
// ============================================================
loadSite();
$('year').textContent = new Date().getFullYear();
renderCart();

setTimeout(() => {
  speak('أهلاً وسهلاً فيك بمطعم الشام، احكيلي شو بتحب تطلب؟');
}, 800);