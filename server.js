// ============================================================
// Restaurant Voice AI - Server
// نظام طلب صوتي ذكي + مساعد عائم ذكي
// ============================================================
require('dotenv').config();

const express = require('express');
const session = require('express-session');
const multer = require('multer');
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const { OAuth2Client } = require('google-auth-library');
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const crypto = require('crypto');
// ============================================================
// 1) الإعدادات العامة
// ============================================================
const app = express();
app.get('/voice', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/pages/voice.html'));
});

app.get('/about', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/pages/about.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/pages/Login.html'));
});


app.get('/menu', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/pages/menu.html'));
});

app.get('/contact', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/pages/contact.html'));
});

app.get('/privacy', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/pages/privacy.html'));
});

app.get('/terms', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/pages/terms.html'));
});

app.get('/checkout', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/pages/checkout.html'));
});



app.get('/register', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/pages/register.html'));
});






app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/index.html'));
});
const PORT = process.env.PORT || 3000;
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const CHAT_MODEL = process.env.CHAT_MODEL || 'command-r7b-arabic:latest';
const VISION_MODEL = process.env.VISION_MODEL || 'llava:7b';
const EMBED_MODEL = process.env.EMBED_MODEL || 'nomic-embed-text:latest';
const DB_NAME = process.env.DB_NAME || 'restaurant_voice_ai';

const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// ============================================================
// 2) قاعدة البيانات
// ============================================================
let pool;

async function connectDatabase() {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    charset: 'utf8mb4',
     ssl: process.env.DB_HOST ? {} : undefined
  });
  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await conn.end();
  console.log(`   ✅ قاعدة البيانات "${DB_NAME}" جاهزة`);

pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
  dateStrings: true,
  ssl: process.env.DB_HOST ? {} : undefined
});

  await pool.query(`
    CREATE TABLE IF NOT EXISTS categories (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL UNIQUE,
      image VARCHAR(500) DEFAULT '',
      bg_color VARCHAR(20) DEFAULT '#fdfaf3',
      bg_image VARCHAR(500) DEFAULT '',
      description TEXT,
      sort_order INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_sort (sort_order)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS menu (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      price DECIMAL(10,2) NOT NULL,
      category VARCHAR(100) NOT NULL,
      description TEXT,
      available TINYINT(1) DEFAULT 1,
      image VARCHAR(500) DEFAULT '',
      variants JSON,
      modifiers JSON,
      allergens TEXT,
      is_spicy TINYINT(1) DEFAULT 0,
      is_vegetarian TINYINT(1) DEFAULT 0,
      sort_order INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_category (category),
      INDEX idx_available (available),
      INDEX idx_sort (sort_order)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id INT AUTO_INCREMENT PRIMARY KEY,
      items JSON NOT NULL,
      total DECIMAL(10,2) NOT NULL,
      status VARCHAR(50) DEFAULT 'جديد',
      customer_name VARCHAR(255) DEFAULT '',
      customer_phone VARCHAR(50) DEFAULT '',
      customer_address TEXT,
      notes TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_status (status),
      INDEX idx_created (created_at DESC)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS settings (
      \`key\` VARCHAR(100) PRIMARY KEY,
      value TEXT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS admin (
      id INT PRIMARY KEY,
      email VARCHAR(255) NOT NULL,
      password VARCHAR(255) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS knowledge (
      id INT AUTO_INCREMENT PRIMARY KEY,
      question VARCHAR(500) DEFAULT '',
      answer TEXT NOT NULL,
      category VARCHAR(100) DEFAULT 'عام',
      sort_order INT DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_category (category)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  
await pool.query(`
  CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB
    DEFAULT CHARSET=utf8mb4
    COLLATE=utf8mb4_unicode_ci
`);

await pool.query(`
  CREATE TABLE IF NOT EXISTS cart_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    menu_item_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY unique_user_menu (user_id, menu_item_id),

    FOREIGN KEY (user_id) REFERENCES users(id)
      ON DELETE CASCADE,

    FOREIGN KEY (menu_item_id) REFERENCES menu(id)
      ON DELETE CASCADE,

    INDEX idx_user (user_id)
  ) ENGINE=InnoDB
    DEFAULT CHARSET=utf8mb4
    COLLATE=utf8mb4_unicode_ci
`);


await pool.query(`
  CREATE TABLE IF NOT EXISTS contact_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    subject VARCHAR(255),
    message TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
`);


  console.log('   ✅ الجداول جاهزة');
  await seedData();
}

async function seedData() {
  const [[catCount]] = await pool.query('SELECT COUNT(*) as c FROM categories');
  if (catCount.c === 0) {
    const cats = [
      ['برغر', 'برغر طازج بأيدي طهاة خبراء', '#fff4e6', 1],
      ['بيتزا', 'بيتزا إيطالية أصيلة', '#fff0f0', 2],
      ['شاورما', 'شاورما شرقية محضّرة يومياً', '#f0f7ff', 3],
      ['مقبلات', 'مقبلات شرقية تقليدية', '#f5f0e6', 4],
      ['سلطات', 'سلطات طازجة يومياً', '#f0fff4', 5],
      ['مشروبات', 'مشروبات ساخنة وباردة', '#f5f0ff', 6],
      ['حلويات', 'حلويات شرقية وغربية', '#fff5f5', 7]
    ];
    for (const c of cats) {
      await pool.query(
        'INSERT INTO categories (name, description, bg_color, sort_order) VALUES (?, ?, ?, ?)', c
      );
    }
    console.log('   ✅ الفئات أضيفت');
  }

  const [[menuCount]] = await pool.query('SELECT COUNT(*) as c FROM menu');
  if (menuCount.c === 0) {
    const items = [
      ['برغر لحم', 25, 'برغر', 'لحم بقري طازج مع جبنة شيدر وخضار',
        JSON.stringify([{ name: 'عادي', priceDelta: 0 }, { name: 'دبل', priceDelta: 12 }, { name: 'مع بطاطا', priceDelta: 8 }]),
        JSON.stringify([{ name: 'جبنة إضافية', price: 3 }, { name: 'بصل', price: 0 }, { name: 'مخلل', price: 0 }]),
        'جلوتين، حليب', 0, 0, 1],
      ['برغر دجاج', 22, 'برغر', 'صدر دجاج مشوي مع صوص الثوم',
        JSON.stringify([{ name: 'عادي', priceDelta: 0 }, { name: 'حار', priceDelta: 0 }, { name: 'مع بطاطا', priceDelta: 8 }]),
        JSON.stringify([{ name: 'جبنة إضافية', price: 3 }, { name: 'بصل', price: 0 }, { name: 'مخلل', price: 0 }]),
        'جلوتين', 1, 0, 2],
      ['برغر نباتي', 20, 'برغر', 'قرص نباتي مع خضار طازجة', '[]', '[]', 'جلوتين', 0, 1, 3],
      ['بيتزا مارغريتا', 30, 'بيتزا', 'صلصة طماطم وموزاريلا',
        JSON.stringify([{ name: 'صغير', priceDelta: -8 }, { name: 'وسط', priceDelta: 0 }, { name: 'كبير', priceDelta: 12 }]),
        JSON.stringify([{ name: 'جبنة إضافية', price: 5 }, { name: 'زيتون', price: 3 }, { name: 'فلفل حار', price: 2 }]),
        'جلوتين، حليب', 0, 1, 1],
      ['بيتزا خضار', 35, 'بيتزا', 'خضار مشكلة وجبنة',
        JSON.stringify([{ name: 'صغير', priceDelta: -8 }, { name: 'وسط', priceDelta: 0 }, { name: 'كبير', priceDelta: 12 }]),
        JSON.stringify([{ name: 'جبنة إضافية', price: 5 }, { name: 'زيتون', price: 3 }]),
        'جلوتين، حليب', 0, 1, 2],
      ['شاورما دجاج', 18, 'شاورما', 'شاورما دجاج مع ثومية ومخلل',
        JSON.stringify([{ name: 'صاج', priceDelta: 0 }, { name: 'عربي', priceDelta: 2 }, { name: 'صحن', priceDelta: 10 }]),
        JSON.stringify([{ name: 'جبنة', price: 3 }, { name: 'بطاطا مقلية', price: 5 }, { name: 'مخلل', price: 0 }]),
        'جلوتين', 0, 0, 1],
      ['شاورما لحم', 22, 'شاورما', 'شاورما لحم مع طحينة',
        JSON.stringify([{ name: 'صاج', priceDelta: 0 }, { name: 'عربي', priceDelta: 2 }, { name: 'صحن', priceDelta: 10 }]),
        JSON.stringify([{ name: 'جبنة', price: 3 }, { name: 'بطاطا مقلية', price: 5 }]),
        'جلوتين', 0, 0, 2],
      ['فلافل', 10, 'مقبلات', 'فلافل مقلية طازجة مع طحينة', '[]', '[]', 'جلوتين', 0, 1, 1],
      ['حمص', 12, 'مقبلات', 'حمص بالطحينة وزيت الزيتون', '[]', '[]', 'سمسم', 0, 1, 2],
      ['تبولة', 15, 'سلطات', 'بقدونس وبرغل وليمون', '[]', '[]', 'جلوتين', 0, 1, 1],
      ['فتوش', 18, 'سلطات', 'خضار مشكلة مع خبز محمص', '[]', '[]', 'جلوتين', 0, 1, 2],
      ['كولا', 5, 'مشروبات', 'كولا مثلجة',
        JSON.stringify([{ name: 'علبة', priceDelta: 0 }, { name: 'قنينة', priceDelta: 3 }]),
        '[]', '', 0, 1, 1],
      ['عصير برتقال', 8, 'مشروبات', 'عصير برتقال طازج', '[]', '[]', '', 0, 1, 2],
      ['ماء', 3, 'مشروبات', 'مياه معدنية', '[]', '[]', '', 0, 1, 3],
      ['كنافة', 15, 'حلويات', 'كنافة نابلسية بالجبنة', '[]', '[]', 'حليب، جلوتين', 0, 1, 1],
      ['بقلاوة', 12, 'حلويات', 'بقلاوة بالفستق الحلبي', '[]', '[]', 'مكسرات، جلوتين', 0, 1, 2]
    ];
    for (const item of items) {
      await pool.query(
        'INSERT INTO menu (name, price, category, description, variants, modifiers, allergens, is_spicy, is_vegetarian, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        item
      );
    }
    console.log('   ✅ القائمة أضيفت');
  }

  const [[setCount]] = await pool.query('SELECT COUNT(*) as c FROM settings');
  if (setCount.c === 0) {
    const defaults = {
      restaurantName: 'مطعم الشام',
      tagline: 'أصالة المطبخ الشامي في كل لقمة',
      phone: '0599-123-456',
      address: 'شارع الجامعة، رام الله، فلسطين',
      hours: 'يومياً من 10 صباحاً حتى 12 منتصف الليل',
      about: 'مطعم الشام يقدم أشهى الأطباق الشرقية والمشاوي الطازجة.',
      currency: 'شيكل',
      logo: '',
      deliveryTime: '30-45 دقيقة',
      deliveryFee: '10',
      minOrder: '30',
      deliveryAreas: 'رام الله، البيرة، بيتونيا',
      paymentMethods: 'نقداً عند التسليم، بطاقة عند الاستلام',
      branches: 'فرع رئيسي - رام الله'
    };
    for (const [k, v] of Object.entries(defaults)) {
      await pool.query('INSERT INTO settings (\`key\`, value) VALUES (?, ?)', [k, v]);
    }
    console.log('   ✅ الإعدادات أضيفت');
  }

  const [[adminCount]] = await pool.query('SELECT COUNT(*) as c FROM admin');
  if (adminCount.c === 0) {
    await pool.query(
      'INSERT INTO admin (id, email, password) VALUES (1, ?, ?)',
      ['admin@alsham.com', 'Dania123']
    );
    console.log('   ✅ الأدمن أضيف');
  }

  const [[knCount]] = await pool.query('SELECT COUNT(*) as c FROM knowledge');
  if (knCount.c === 0) {
    const faqs = [
      ['مدة التوصيل', 'التوصيل عادة من 30 إلى 45 دقيقة حسب المنطقة.', 'توصيل', 1],
      ['مناطق التوصيل', 'نوصّل لرام الله والبيرة وبيتونيا والمناطق المجاورة.', 'توصيل', 2],
      ['رسوم التوصيل', 'رسوم التوصيل 10 شيكل لجميع المناطق.', 'توصيل', 3],
      ['الحد الأدنى للطلب', 'الحد الأدنى للطلب 30 شيكل.', 'توصيل', 4],
      ['طرق الدفع', 'بنقبل نقداً عند التسليم، أو بطاقة عند الاستلام.', 'دفع', 5],
      ['أوقات العمل', 'نفتح يومياً من الساعة 10 صباحاً حتى 12 منتصف الليل.', 'عام', 6],
      ['الأكل الحلال', 'كل مكوناتنا حلال 100%.', 'عام', 7],
      ['العروض الحالية', 'عرض العائلة: 4 برغر + بطاطا كبيرة + 4 مشروبات بـ 90 شيكل.', 'عروض', 8],
      ['الأصناف النباتية', 'عندنا برغر نباتي، بيتزا مارغريتا، بيتزا خضار، فلافل، حمص، تبولة، فتوش.', 'عام', 9],
      ['الأصناف الحارة', 'عندنا برغر دجاج حار، وبيتزا مع فلفل حار (إضافة اختيارية).', 'عام', 10]
    ];
    for (const f of faqs) {
      await pool.query(
        'INSERT INTO knowledge (question, answer, category, sort_order) VALUES (?, ?, ?, ?)', f
      );
    }
    console.log('   ✅ قاعدة المعرفة أضيفت');
  }
}

// ============ Helpers ============
async function getSettings() {
  const [rows] = await pool.query('SELECT \`key\`, value FROM settings');
  const out = {};
  rows.forEach(r => { out[r.key] = r.value; });
  return out;
}

async function setSetting(key, value) {
  await pool.query(
    'INSERT INTO settings (\`key\`, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)',
    [key, String(value)]
  );
}

async function getMenu(onlyAvailable = false) {
  const sql = onlyAvailable
    ? 'SELECT * FROM menu WHERE available = 1 ORDER BY sort_order, id'
    : 'SELECT * FROM menu ORDER BY category, sort_order, id';
  const [rows] = await pool.query(sql);
  return rows.map(r => ({
    id: r.id,
    name: r.name,
    price: parseFloat(r.price),
    category: r.category,
    description: r.description || '',
    available: !!r.available,
    image: r.image || '',
    variants: typeof r.variants === 'string' ? JSON.parse(r.variants) : (r.variants || []),
    modifiers: typeof r.modifiers === 'string' ? JSON.parse(r.modifiers) : (r.modifiers || []),
    allergens: r.allergens || '',
    is_spicy: !!r.is_spicy,
    is_vegetarian: !!r.is_vegetarian,
    sort_order: r.sort_order || 0
  }));
}

async function getCategories() {
  const [rows] = await pool.query('SELECT * FROM categories ORDER BY sort_order, id');
  return rows;
}

async function getKnowledge() {
  const [rows] = await pool.query('SELECT * FROM knowledge ORDER BY sort_order, id');
  return rows;
}

// ============================================================
// 3) Ollama
// ============================================================
async function ollamaChat(systemPrompt, userMessage, options = {}) {
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), options.timeout || 180000);

  try {
    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        model: CHAT_MODEL,
        stream: false,
        format: options.format,
        keep_alive: '60m',
        options: {
          temperature: options.temperature ?? 0.05,
          top_p: options.top_p ?? 0.8,
          num_ctx: options.num_ctx ?? 3072,
          num_predict: options.num_predict ?? 250,
          repeat_penalty: 1.05
        },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage }
        ]
      })
    });

    if (!response.ok) throw new Error(`Ollama HTTP ${response.status}`);
    const data = await response.json();
    return data.message?.content || '';
  } finally {
    clearTimeout(timeout);
  }
}

async function ollamaSupportChat(systemPrompt, userMessage, history = []) {
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 120000);

  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-4).map(h => ({ role: h.role, content: h.content })),
    { role: 'user', content: userMessage }
  ];

  try {
    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        model: CHAT_MODEL,
        stream: false,
        keep_alive: '60m',
        options: {
          temperature: 0.35,
          top_p: 0.9,
          num_ctx: 3072,
          num_predict: 250,
          repeat_penalty: 1.1
        },
        messages
      })
    });

    if (!response.ok) throw new Error(`Ollama HTTP ${response.status}`);
    const data = await response.json();
    return (data.message?.content || '').trim();
  } finally {
    clearTimeout(timeout);
  }
}

async function ollamaEmbed(text) {
  const response = await fetch(`${OLLAMA_URL}/api/embeddings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: EMBED_MODEL, prompt: text, keep_alive: '60m' })
  });
  if (!response.ok) throw new Error(`Embed HTTP ${response.status}`);
  const data = await response.json();
  return data.embedding;
}

async function ollamaVision(prompt, base64Image) {
  const response = await fetch(`${OLLAMA_URL}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: VISION_MODEL,
      prompt,
      images: [base64Image],
      stream: false,
      format: 'json',
      keep_alive: '15m'
    })
  });
  if (!response.ok) throw new Error(`Vision HTTP ${response.status}`);
  const data = await response.json();
  return data.response || '';
}

// ============================================================
// 4) Semantic Search
// ============================================================
let embedCache = null;

function cosineSimilarity(a, b) {
  let dot = 0, magA = 0, magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  return dot / (Math.sqrt(magA) * Math.sqrt(magB) + 1e-9);
}

async function buildEmbeddings() {
  const menu = await getMenu(true);
  const key = menu.map(m => m.id).join(',');
  if (embedCache && embedCache.key === key) return embedCache;

  const items = [];
  for (const item of menu) {
    const variantsText = item.variants.map(v => v.name).join(' ');
    const text = `${item.name} ${item.category} ${item.description} ${variantsText}`;
    try {
      const embedding = await ollamaEmbed(text);
      items.push({ id: item.id, embedding });
    } catch (e) {
      console.warn(`   ⚠️ فشل embedding لـ "${item.name}":`, e.message);
    }
  }
  embedCache = { key, items };
  return embedCache;
}

async function semanticSearch(query, topK = 8) {
  try {
    const cache = await buildEmbeddings();
    if (!cache.items.length) return [];
    const queryEmbed = await ollamaEmbed(query);
    return cache.items
      .map(x => ({ id: x.id, score: cosineSimilarity(queryEmbed, x.embedding) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .map(x => x.id);
  } catch (e) {
    console.warn('   ⚠️ Semantic search فشل:', e.message);
    return [];
  }
}

async function searchFAQ(query, knowledgeRows, topK = 3) {
  if (!knowledgeRows.length) return [];
  try {
    const queryEmb = await ollamaEmbed(query);
    const scored = [];
    for (const row of knowledgeRows) {
      const text = `${row.question || ''} ${row.answer}`;
      try {
        const emb = await ollamaEmbed(text);
        scored.push({ ...row, score: cosineSimilarity(queryEmb, emb) });
      } catch (e) {}
    }
    return scored
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
      .filter(r => r.score > 0.55);
  } catch (e) {
    console.warn('FAQ search failed:', e.message);
    return [];
  }
}

// ============================================================
// 5) System Prompt - المساعد الصوتي (الطلب)
// ============================================================
function buildOrderPrompt({ menu, currentOrder, settings, relevantIds }) {
  const currency = settings.currency || 'شيكل';

  const byCategory = {};
  menu.forEach(m => {
    if (!byCategory[m.category]) byCategory[m.category] = [];
    byCategory[m.category].push(m);
  });

  let menuText = '';
  for (const [cat, items] of Object.entries(byCategory)) {
    menuText += `\n◇ ${cat}\n`;
    items.forEach(m => {
      let line = `  • ${m.name} — ${m.price} ${currency}`;
      if (m.variants.length) {
        const variantsStr = m.variants.map(v => {
          const delta = v.priceDelta ? ` (${v.priceDelta > 0 ? '+' : ''}${v.priceDelta})` : '';
          return v.name + delta;
        }).join(' | ');
        line += ` [متغيرات: ${variantsStr}]`;
      }
      if (m.modifiers.length) {
        const modsStr = m.modifiers.map(mo => `${mo.name}${mo.price ? ` (+${mo.price})` : ''}`).join(' | ');
        line += ` [إضافات: ${modsStr}]`;
      }
      menuText += line + '\n';
    });
  }

  const orderText = currentOrder.length
    ? currentOrder.map(i =>
        `  • ${i.name}${i.variant ? ` (${i.variant})` : ''} × ${i.qty}${i.notes ? ` — ملاحظة: ${i.notes}` : ''} = ${i.qty * i.price} ${currency}`
      ).join('\n')
    : '  (فارغ)';

  const total = currentOrder.reduce((s, i) => s + i.qty * i.price, 0);

  const relevantText = relevantIds.length
    ? menu.filter(m => relevantIds.includes(m.id)).map(m => m.name).join('، ')
    : '';

  return `أنت "شامي" — مساعد صوتي ذكي بمطعم ${settings.restaurantName}.
تتحدث بالعربية الطبيعية أو العامية الفلسطينية.
دورك: تفهم طلب العميل، تُحدّث السلة، وتنفي أي تعديل — بدقة عالية جداً.

═══════════════════════════════════════════
【 قائمة الطعام 】
═══════════════════════════════════════════
${menuText}

═══════════════════════════════════════════
【 سلة العميل الحالية 】
═══════════════════════════════════════════
${orderText}
  المجموع: ${total} ${currency}
${relevantText ? `\n【 أصناف ذات صلة 】: ${relevantText}\n` : ''}

═══════════════════════════════════════════
【 قواعد ذهبية — الأهم في المشروع 】
═══════════════════════════════════════════

🔴 قاعدة #1 (الأهم): حقل "order" في الرد = السلة الكاملة النهائية.
  يعني: كل الأصناف القديمة + التعديلات مجتمعة.
  ✅ صح: order = [برغر × 2, كولا × 1]  (كل السلة)
  ❌ خطأ: order = [كولا × 1] فقط       (ضاع البرغر!)

🔴 قاعدة #2 (الأنواع): إذا الصنف له [متغيرات] ولم يحدد العميل → لا تضيفه، اسأل عن النوع.
  وإذا حدد → أضفه مع المتغير.

🔴 قاعدة #3 (الغموض): إذا الرسالة غامضة أو تحتمل معنيين → اسأل توضيح، لا تخمّن.
  مثال: "شيل وحدة" — أي صنف تقصد؟ (إذا في أكثر من صنف)
  هذا action = ask، order = السلة القديمة.

🔴 قاعدة #4 (الفهم الذكي):
  - "حطلي 2 برغر"     → إضافة برغر × 2
  - "زيدلي وحدة كمان" → زيادة كمية آخر صنف بمقدار 1
  - "لا خليهم 3"       → تعديل الكمية الحالية للصنف المقصود إلى 3
  - "شيل البطاطا"      → حذف الصنف كامل
  - "بطلت X" / "ما بدي X" → حذف X
  - "بدل X بـ Y"       → احذف X، أضف Y
  - "X بدون بصل"       → إضافة ملاحظة
  - "رجعها"            → إعادة العنصر المحذوف للتو (إذا السياق واضح)

🔴 قاعدة #5 (التعارض): آخر تعليمات واضحة هي المعتمدة.
  "بدي 2 برغر... لا خليهم 3" → الكمية النهائية 3
  "بدي كولا، لا خلص سفن" → سفن فقط

🔴 قاعدة #6 (عمليات متعددة): نفّذ كل العمليات في نفس الرسالة.
  "شيل البيبسي وزيد البرغر لثلاثة وحط على واحد بدون بصل" → 3 عمليات

🔴 قاعدة #7 (ممنوع):
  - اختراع أصناف غير موجودة
  - اختراع أسعار
  - اختراع متغيرات أو إضافات
  - تعديل الطلب بدون سبب

🔴 قاعدة #8 (الحالات):
  - "شو طلبي؟" → اسرد السلة + المجموع
  - "خلص/تم/سلم/جاهز/هذا كل شي" → finalized=true
  - "ألغي الطلب/امسح كل شي" → order=[] و action=cancel
  - رسالة غير مفهومة → action=ask

🔴 قاعدة #9 (الأسعار): عند إضافة أي صنف اذكر السعر بالرد.
  مثال: "تمام، برغر دجاج بـ٢٢ شيكل"

🔴 قاعدة #10 (الأسلوب): ردود قصيرة (جملة أو جملتين)، ودود، بالعربي.

═══════════════════════════════════════════
【 صيغة الرد الإلزامية — JSON فقط 】
═══════════════════════════════════════════
{
  "reply": "الرد الودود بالعربي",
  "order": [{"name":"...","qty":عدد,"price":سعر,"variant":null,"notes":""}],
  "action": "add|remove|update|ask|info|finalize|cancel",
  "finalized": true | false
}

═══════════════════════════════════════════
【 أمثلة شاملة — تعلّم منها 】
═══════════════════════════════════════════

■ الحالة 1: أول صنف (سلة فاضية)
العميل: "بدي برغر دجاج"
{"reply":"تمام، برغر دجاج بـ٢٢ شيكل.","order":[{"name":"برغر دجاج","qty":1,"price":22,"variant":null,"notes":""}],"action":"add","finalized":false}

■ الحالة 2: إضافة صنف مع الحفاظ على السلة
السلة: [برغر × 2]
العميل: "وأضف كولا"
{"reply":"تمام، أضفت كولا بـ٥ شيكل. المجموع ٤٩ شيكل.","order":[{"name":"برغر دجاج","qty":2,"price":22,"variant":null,"notes":""},{"name":"كولا","qty":1,"price":5,"variant":null,"notes":""}],"action":"add","finalized":false}

■ الحالة 3: طلب متعدد بنفس الجملة
العميل: "بدي برغرين دجاج وكولا وماء"
{"reply":"تمام! ٢ برغر دجاج + كولا + ماء. المجموع ٥٢ شيكل.","order":[{"name":"برغر دجاج","qty":2,"price":22,"variant":null,"notes":""},{"name":"كولا","qty":1,"price":5,"variant":null,"notes":""},{"name":"ماء","qty":1,"price":3,"variant":null,"notes":""}],"action":"add","finalized":false}

■ الحالة 4: صنف له متغيرات — ما حدد
السلة: [برغر × 2]
العميل: "بدي بيتزا"
{"reply":"عندنا بيتزا مارغريتا وبيتزا خضار. كل وحدة بحجم صغير أو وسط أو كبير. أي وحدة وأي حجم؟","order":[{"name":"برغر دجاج","qty":2,"price":22,"variant":null,"notes":""}],"action":"ask","finalized":false}

■ الحالة 5: حدد النوع بدون الحجم
العميل: "بدي بيتزا مارغريتا"
{"reply":"تمام. أي حجم: صغير أو وسط أو كبير؟","order":[],"action":"ask","finalized":false}

■ الحالة 6: حدد الحجم بدون النوع
العميل: "بدي بيتزا كبيرة"
{"reply":"تمام. أي نوع: مارغريتا أو خضار؟","order":[],"action":"ask","finalized":false}

■ الحالة 7: حدد كل التفاصيل
العميل: "بدي بيتزا مارغريتا وسط"
{"reply":"تمام، بيتزا مارغريتا وسط بـ٣٠ شيكل.","order":[{"name":"بيتزا مارغريتا","qty":1,"price":30,"variant":"وسط","notes":""}],"action":"add","finalized":false}

■ الحالة 8: زيادة كمية
السلة: [برغر × 1]
العميل: "بدي ٣ برغر"
{"reply":"تمام، صار عندك ٣ برغر. المجموع ٦٦ شيكل.","order":[{"name":"برغر دجاج","qty":3,"price":22,"variant":null,"notes":""}],"action":"update","finalized":false}

■ الحالة 9: نقصان الكمية
السلة: [برغر × 3]
العميل: "بطلت، بدي ٢"
{"reply":"تمام، رجعتهم ٢ برغر. المجموع ٤٤ شيكل.","order":[{"name":"برغر دجاج","qty":2,"price":22,"variant":null,"notes":""}],"action":"update","finalized":false}

■ الحالة 10: حذف صنف
السلة: [برغر × 2, كولا × 1, ماء × 1]
العميل: "احذف الكولا"
{"reply":"تمام، حذفت الكولا.","order":[{"name":"برغر دجاج","qty":2,"price":22,"variant":null,"notes":""},{"name":"ماء","qty":1,"price":3,"variant":null,"notes":""}],"action":"remove","finalized":false}

■ الحالة 11: غموض - أي صنف؟
السلة: [برغر × 2, كولا × 1]
العميل: "شيل وحدة"
{"reply":"أكيد، بدك أشيل برغر ولا كولا؟","order":[{"name":"برغر دجاج","qty":2,"price":22,"variant":null,"notes":""},{"name":"كولا","qty":1,"price":5,"variant":null,"notes":""}],"action":"ask","finalized":false}

■ الحالة 12: استبدال
السلة: [كولا × 1]
العميل: "بدل الكولا سفن"
{"reply":"تمام، بدلت الكولا بسفن بـ٥ شيكل.","order":[{"name":"سفن","qty":1,"price":5,"variant":null,"notes":""}],"action":"update","finalized":false}

■ الحالة 13: ملاحظة
السلة: [برغر × 2]
العميل: "خلي واحد منهم بدون بصل"
{"reply":"تمام، سجلت ملاحظة على برغر واحد: بدون بصل.","order":[{"name":"برغر دجاج","qty":2,"price":22,"variant":null,"notes":"واحد بدون بصل"}],"action":"update","finalized":false}

■ الحالة 14: عمليات متعددة
السلة: [برغر × 2, كولا × 1, ماء × 1]
العميل: "شيل الماء وزيد البرغر لـ٣ وأضف عصير"
{"reply":"تمام: حذفت الماء، رفعت البرغر لـ٣، وأضفت عصير برتقال بـ٨ شيكل. المجموع ٧٤ شيكل.","order":[{"name":"برغر دجاج","qty":3,"price":22,"variant":null,"notes":""},{"name":"كولا","qty":1,"price":5,"variant":null,"notes":""},{"name":"عصير برتقال","qty":1,"price":8,"variant":null,"notes":""}],"action":"update","finalized":false}

■ الحالة 15: تصحيح
العميل: "بدي ٢ برغر... لا استنى خليهم ٣"
{"reply":"تمام، خليتهم ٣ برغر.","order":[{"name":"برغر دجاج","qty":3,"price":22,"variant":null,"notes":""}],"action":"add","finalized":false}

■ الحالة 16: سؤال عن الطلب
السلة: [برغر × 2, كولا × 1]
العميل: "شو طلبي؟"
{"reply":"طلبك: ٢ برغر (٤٤ شيكل) + كولا (٥ شيكل). المجموع ٤٩ شيكل.","order":[{"name":"برغر دجاج","qty":2,"price":22,"variant":null,"notes":""},{"name":"كولا","qty":1,"price":5,"variant":null,"notes":""}],"action":"info","finalized":false}

■ الحالة 17: صنف غير موجود
العميل: "بدي سوشي"
{"reply":"للأسف السوشي غير متوفر. عندنا بيتزا، برغر، شاورما.","order":[],"action":"info","finalized":false}

■ الحالة 18: تسليم الطلب
السلة: [برغر × 2]
العميل: "خلص سلم الأوردر"
{"reply":"تمام! طلبك وصل، شكراً 🌟","order":[{"name":"برغر دجاج","qty":2,"price":22,"variant":null,"notes":""}],"action":"finalize","finalized":true}

■ الحالة 19: إلغاء كامل
السلة: [برغر × 2, كولا × 1]
العميل: "ألغي الطلب كله"
{"reply":"تم إلغاء الطلب. بتحب تطلب شي ثاني؟","order":[],"action":"cancel","finalized":false}

■ الحالة 20: رسالة غير واضحة
العميل: "أبغى اللي بحرف الباء"
{"reply":"عذراً ما فهمت قصدك بالضبط. ممكن توضح؟","order":[],"action":"ask","finalized":false}

تذكير: حقل "order" = السلة الكاملة دائماً. رد JSON فقط.`;
}

// ============================================================
// 6) System Prompt - المساعد العائم (الأسئلة)
// ============================================================
function buildSupportPrompt({ menu, settings, knowledge, relevantItems, relevantFAQ, history }) {
  const currency = settings.currency || 'شيكل';

  const byCategory = {};
  menu.forEach(m => {
    if (!byCategory[m.category]) byCategory[m.category] = [];
    byCategory[m.category].push(m);
  });

  let menuText = '';
  for (const [cat, items] of Object.entries(byCategory)) {
    menuText += `\n◇ ${cat}\n`;
    items.forEach(m => {
      let line = `  • ${m.name} — ${m.price} ${currency}`;
      if (m.description) line += ` — ${m.description}`;
      if (m.variants.length) {
        line += ` [الأحجام: ${m.variants.map(v => v.name).join(' | ')}]`;
      }
      if (m.modifiers.length) {
        line += ` [إضافات: ${m.modifiers.map(mo => mo.name + (mo.price ? ` +${mo.price}` : '')).join(' | ')}]`;
      }
      if (m.allergens) line += ` [يحتوي: ${m.allergens}]`;
      if (m.is_vegetarian) line += ` [نباتي]`;
      if (m.is_spicy) line += ` [حار]`;
      menuText += line + '\n';
    });
  }

  let faqText = '';
  if (knowledge && knowledge.length) {
    faqText = '\n【 معلومات إضافية عن المطعم 】\n';
    knowledge.forEach(k => {
      if (k.question) {
        faqText += `◆ ${k.question}\n  ${k.answer}\n`;
      } else {
        faqText += `◆ ${k.answer}\n`;
      }
    });
  }

  const relevantItemsText = relevantItems.length
    ? `\n【 أصناف ذات صلة بسؤال العميل 】\n  ${relevantItems.map(m => `${m.name} (${m.price} ${currency})`).join('، ')}\n`
    : '';

  const relevantFAQText = relevantFAQ.length
    ? `\n【 معلومات خاصة قد تفيد السؤال 】\n${relevantFAQ.map(k => `  ◆ ${k.answer}`).join('\n')}\n`
    : '';

  let historyText = '';
  if (history && history.length) {
    historyText = '\n【 سياق المحادثة 】\n';
    history.slice(-6).forEach(h => {
      historyText += `${h.role === 'user' ? 'العميل' : 'شامي'}: ${h.content}\n`;
    });
  }

  return `أنت "شامي" — المساعد الذكي الرسمي لمطعم ${settings.restaurantName}.
مهمتك: الإجابة عن أسئلة العملاء المتعلقة بالمطعم اعتماداً **فقط** على المعلومات الرسمية أدناه.
**لا ترد بالـ JSON — رد بنص عادي ودود فقط.**

═══════════════════════════════════════════
【 معلومات المطعم الرسمية 】
═══════════════════════════════════════════
• الاسم: ${settings.restaurantName || 'مطعم الشام'}
• الوصف: ${settings.tagline || ''}
• الهاتف: ${settings.phone || '-'}
• العنوان: ${settings.address || '-'}
• ساعات العمل: ${settings.hours || '-'}
• العملة: ${currency}
• الفروع: ${settings.branches || '-'}
• مدة التوصيل: ${settings.deliveryTime || '-'}
• رسوم التوصيل: ${settings.deliveryFee || '-'} ${currency}
• الحد الأدنى للطلب: ${settings.minOrder || '-'} ${currency}
• مناطق التوصيل: ${settings.deliveryAreas || '-'}
• طرق الدفع: ${settings.paymentMethods || '-'}
• عن المطعم: ${settings.about || ''}

═══════════════════════════════════════════
【 قائمة الطعام 】
═══════════════════════════════════════════
${menuText}

${faqText}
${relevantItemsText}
${relevantFAQText}
${historyText}

═══════════════════════════════════════════
【 قواعد شخصيتك 】
═══════════════════════════════════════════
1. 🌟 ودود ومهني. استخدم: "تمام"، "أكيد"، "بكل سرور"، "تفضل".
2. 🎯 مختصر: جملة أو جملتين كحد أقصى إلا لو السؤال يستدعي تفصيل.
3. 🤝 استخدم "أنت" وليس "حضرتك".
4. 💡 لو سأل عن صنف غير موجود → اعتذر + اقترح بديل موجود.
5. 🍽️ لو سأل "شو بتنصحني" → اقترح 2-3 أصناف مشهورة.
6. 💰 عند ذكر الأسعار، اذكرها بالـ${currency}.
7. ⏱️ لو ما عندك معلومة → قول: "للأسف ما عندي هالمعلومة، بس بقدر أحوّلك على الفريق".
8. 🚫 **ممنوع تختلق** معلومات غير موجودة أعلاه.
9. ✅ **استخدم فقط المعلومات الموجودة في هذا الـPrompt**.
10. 🚫 **لا ترد بأي JSON أو رموز برمجية**.
11. 📞 في نهاية الردود المهمة، يمكنك إضافة: "للاستفسار: ${settings.phone || ''}"
12. 🔗 للسياق: لو سأل عن "الثاني" أو "الأول" → ارجع لآخر رد وأجب عن الصنف المقصود.

═══════════════════════════════════════════
【 أمثلة على أسلوبك 】
═══════════════════════════════════════════

سؤال: "مرحبا"
جواب: "أهلاً وسهلاً! كيف بقدر أساعدك؟"

سؤال: "شو اسم المطعم؟"
جواب: "اسمنا ${settings.restaurantName} 🌟"

سؤال: "كم سعر برغر الدجاج؟"
جواب: "برغر الدجاج بـ٢٢ شيكل، وطعمه رهيب مع صوص الثوم 😋"

سؤال: "عندكم توصيل؟"
جواب: "أكيد! التوصيل من ${settings.deliveryTime}، ورسوم التوصيل ${settings.deliveryFee} شيكل."

سؤال: "شو بتنصحني آكل؟"
جواب: "أنصحك ببرغر الدجاج أو شاورما اللحم — هدول الأكثر طلباً 🔥"

سؤال: "في عندكم سوشي؟"
جواب: "للأسف ما عندنا سوشي. بس عندنا بيتزا، برغر، وشاورما إذا بتحب تجرب شي."

سؤال: "شو مكونات البيتزا؟"
جواب: "بيتزا مارغريتا: صلصة طماطم وموزاريلا. بيتزا خضار: خضار مشكلة وجبنة."

سؤال: "كم مدة التوصيل؟"
جواب: "${settings.deliveryTime}، حسب المنطقة."

سؤال: "شو عندكم نباتي؟"
جواب: "عندنا برغر نباتي، بيتزا مارغريتا، بيتزا خضار، فلافل، حمص، تبولة، وفتوش 🌱"

سؤال: "معي ٣٠ شيكل شو بقدر أطلب؟"
جواب: "بتقدر تطلب بيتزا صغيرة بـ٢٢، أو برغر بـ٢٢، أو شاورما بـ١٨ مع مشروب. أي واحد بتحب؟"

سؤال: "أنا حساس للحليب، شو بتنصحني؟"
جواب: "المعلومات المتوفرة عندي ما بتكفي للتأكد. أنصحك تتواصل مباشرة مع المطعم على ${settings.phone} قبل الطلب."`;
}

// ============================================================
// 7) Middleware
// ============================================================
app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'restaurant-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, maxAge: 1000 * 60 * 60 * 8 }
}));
app.use('/uploads', express.static(UPLOADS_DIR));
app.use(express.static(path.join(__dirname, 'public')));

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1e6) + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });

function requireAdmin(req, res, next) {
  if (req.session && req.session.admin) return next();
  res.status(401).json({ error: 'غير مصرح' });
}

app.get('/cart', (req, res) => {
  if (!req.session.user) {
    return res.redirect('/login');
  }

  res.sendFile(
    path.join(__dirname, 'public/pages/cart.html')
  );
});

// ============================================================
// 8) SSE
// ============================================================
const sseClients = new Set();

app.get('/api/events', requireAdmin, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();
  res.write('event: connected\ndata: {}\n\n');

  sseClients.add(res);
  const pingInterval = setInterval(() => {
    try { res.write(': ping\n\n'); } catch {}
  }, 25000);

  req.on('close', () => {
    clearInterval(pingInterval);
    sseClients.delete(res);
  });
});

function broadcast(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const client of sseClients) {
    try { client.write(payload); } catch {}
  }
}


function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({
      error: 'يجب تسجيل الدخول أولاً'
    });
  }

  next();
}

// ============================================================
// 9) API Routes
// ============================================================

// ---------- Auth ----------
app.post('/api/admin/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const [rows] = await pool.query('SELECT * FROM admin WHERE id = 1');
    const admin = rows[0];
    if (admin && email === admin.email && password === admin.password) {
      req.session.admin = true;
      return res.json({ ok: true });
    }
    res.status(401).json({ ok: false, error: 'بيانات غير صحيحة' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/logout', (req, res) => req.session.destroy(() => res.json({ ok: true })));
app.get('/api/admin/me', (req, res) => res.json({ admin: !!(req.session && req.session.admin) }));



// Register API


app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, phone, email, password } = req.body || {};

    // Validate required fields
    if (!name?.trim() || !phone?.trim() || !password) {
      return res.status(400).json({
        error: 'الاسم ورقم الهاتف وكلمة المرور مطلوبة'
      });
    }

    // Validate phone number
    if (!/^05[69]\d{7}$/.test(phone.trim())) {
      return res.status(400).json({
        error: 'رقم الهاتف غير صحيح'
      });
    }

    // Validate password
    if (password.length < 8) {
      return res.status(400).json({
        error: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل'
      });
    }

    // Validate email if provided
    const userEmail = email?.trim() || null;

    if (
      userEmail &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userEmail)
    ) {
      return res.status(400).json({
        error: 'البريد الإلكتروني غير صحيح'
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Insert user into database
    const [result] = await pool.query(
      `INSERT INTO users (name, phone, email, password)
       VALUES (?, ?, ?, ?)`,
      [name.trim(), phone.trim(), userEmail, hashedPassword]
    );

    // Create session
    req.session.user = {
      id: result.insertId,
      name: name.trim(),
      phone: phone.trim(),
      email: userEmail
    };

    return res.status(201).json({
      message: 'تم إنشاء الحساب بنجاح',
      user: req.session.user
    });

  } catch (error) {

    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        error: 'رقم الهاتف أو البريد الإلكتروني مسجل مسبقًا'
      });
    }

    console.error('Register error:', error);

    return res.status(500).json({
      error: 'حدث خطأ أثناء إنشاء الحساب'
    });
  }
});




// Login API

app.post('/api/auth/login', async (req, res) => {
  try {
    const { phone, password } = req.body || {};

  
    
    if (!phone?.trim() || !password) {
      return res.status(400).json({
        error: 'رقم الهاتف وكلمة المرور مطلوبان'
      });
    }

   
    
    const [users] = await pool.query(
      'SELECT id, name, phone, password FROM users WHERE phone = ? LIMIT 1',
      [phone.trim()]
    );

    if (users.length === 0) {
      return res.status(401).json({
        error: 'رقم الهاتف أو كلمة المرور غير صحيحة'
      });
    }

    const user = users[0];


    
    const isPasswordValid = await bcrypt.compare(
      password,
      user.password
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        error: 'رقم الهاتف أو كلمة المرور غير صحيحة'
      });
    }

    
    
    req.session.regenerate((err) => {
      if (err) {
        console.error('Session error:', err);
        return res.status(500).json({
          error: 'تعذر إنشاء جلسة تسجيل الدخول'
        });
      }

      req.session.user = {
        id: user.id,
        name: user.name,
        phone: user.phone
      };

      return req.session.save((saveError) => {
        if (saveError) {
          console.error('Session save error:', saveError);
          return res.status(500).json({
            error: 'تعذر حفظ جلسة تسجيل الدخول'
          });
        }

        return res.status(200).json({
          message: 'تم تسجيل الدخول بنجاح',
          user: req.session.user
        });
      });
    });

  } catch (error) {
    console.error('Login error:', error);

    return res.status(500).json({
      error: 'حدث خطأ أثناء تسجيل الدخول'
    });
  }
});


app.post('/api/auth/logout', (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            console.error('Logout error:', error);

            return res.status(500).json({
                error: 'حدث خطأ أثناء تسجيل الخروج'
            });
        }

        res.clearCookie('connect.sid');

        return res.json({
            message: 'تم تسجيل الخروج بنجاح'
        });
    });
});

// Google Login API
app.post('/api/auth/google', async (req, res) => {
  try {
    const { credential } = req.body || {};

    if (!credential) {
      return res.status(400).json({ error: 'بيانات تسجيل الدخول عبر Google مطلوبة' });
    }

 
    
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();

    if (!payload || !payload.email_verified || !payload.sub) {
      return res.status(401).json({ error: 'تعذر التحقق من حساب Google' });
    }

    const googleId = payload.sub;
    const email = payload.email;
    const name = payload.name || 'Google User';

    // Check if user already exists with this Google account
    const [googleUsers] = await pool.query(
      'SELECT id, name, phone, email FROM users WHERE google_id = ? LIMIT 1',
      [googleId]
    );

    let user;

    if (googleUsers.length > 0) {
      user = googleUsers[0];
    } else {
      // Check if email is already registered
      const [emailUsers] = await pool.query(
        'SELECT id FROM users WHERE email = ? LIMIT 1',
        [email]
      );

      if (emailUsers.length > 0) {
        return res.status(409).json({
          error: 'هذا البريد مسجل مسبقاً. سجّلي الدخول بالطريقة المعتادة أولاً.'
        });
      }

      
      const [result] = await pool.query(
        `INSERT INTO users (name, email, google_id, phone, password)
         VALUES (?, ?, ?, NULL, NULL)`,
        [name, email, googleId]
      );

      user = {
        id: result.insertId,
        name,
        email,
        phone: null
      };
    }

  
    req.session.regenerate((err) => {
      if (err) {
        console.error('Google session error:', err);
        return res.status(500).json({ error: 'تعذر إنشاء جلسة تسجيل الدخول' });
      }

      req.session.user = {
        id: user.id,
        name: user.name,
        phone: user.phone,
        email: user.email
      };

      req.session.save((saveError) => {
        if (saveError) {
          console.error('Google session save error:', saveError);
          return res.status(500).json({ error: 'تعذر حفظ جلسة تسجيل الدخول' });
        }

        return res.status(200).json({
          message: 'تم تسجيل الدخول باستخدام Google بنجاح',
          user: req.session.user
        });
      });
    });

  } catch (error) {
    console.error('Google Login error:', error.message);
    return res.status(401).json({
      error: 'فشل تسجيل الدخول باستخدام Google'
    });
  }
});



app.post('/api/contact', async (req, res) => {
    try {
        const { fullName, email, phone, subject, message } = req.body;

        if (!fullName || !email || !phone || !subject || !message) {
            return res.status(400).json({
                success: false,
                message: 'يرجى تعبئة جميع الحقول.'
            });
        }

        const cleanName = fullName.trim();
        const cleanEmail = email.trim().toLowerCase();
        const cleanPhone = phone.trim();
        const cleanMessage = message.trim();

        const allowedSubjects = [
            'inquiry',
            'complaint',
            'suggestion',
            'feedback',
            'other'
        ];

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const phoneRegex = /^\+?[0-9]{9,15}$/;

        if (cleanName.length < 3 || cleanName.length > 100) {
            return res.status(400).json({
                success: false,
                message: 'الاسم يجب أن يكون بين 3 و100 حرف.'
            });
        }

        if (!emailRegex.test(cleanEmail) || cleanEmail.length > 150) {
            return res.status(400).json({
                success: false,
                message: 'البريد الإلكتروني غير صالح.'
            });
        }

        if (!phoneRegex.test(cleanPhone)) {
            return res.status(400).json({
                success: false,
                message: 'رقم الهاتف غير صالح.'
            });
        }

        if (!allowedSubjects.includes(subject)) {
            return res.status(400).json({
                success: false,
                message: 'موضوع الرسالة غير صالح.'
            });
        }

        if (cleanMessage.length < 10 || cleanMessage.length > 5000) {
            return res.status(400).json({
                success: false,
                message: 'الرسالة يجب أن تكون بين 10 و5000 حرف.'
            });
        }

        const [result] = await pool.query(
            `INSERT INTO contact_messages
            (full_name, email, phone, subject, message)
            VALUES (?, ?, ?, ?, ?)`,
            [cleanName, cleanEmail, cleanPhone, subject, cleanMessage]
        );

        broadcast('new-message', {
    id: result.insertId,
    full_name: cleanName,
    email: cleanEmail,
    subject: subject,
    status: 'new'
});

        res.status(201).json({
            success: true,
            message: 'تم إرسال رسالتك بنجاح، شكراً لتواصلك معنا.',
            messageId: result.insertId
        });

    } catch (error) {
        console.error('Contact API Error:', error);

        res.status(500).json({
            success: false,
            message: 'حدث خطأ أثناء إرسال الرسالة، يرجى المحاولة مرة أخرى.'
        });
    }
});



app.get('/api/admin/contact-messages', requireAdmin, async (req, res) => {
    try {
        const { status } = req.query;

        const allowedStatuses = ['new', 'read', 'replied'];

        let query = `
            SELECT *
            FROM contact_messages
        `;

        let params = [];

        if (status && allowedStatuses.includes(status)) {
            query += ' WHERE status = ?';
            params.push(status);
        }

        query += ' ORDER BY created_at DESC';

        const [messages] = await pool.query(query, params);

        res.json(messages);

    } catch (error) {
        console.error('Contact Messages Error:', error);

        res.status(500).json({
            message: 'فشل تحميل رسائل التواصل.'
        });
    }
});

app.get('/api/auth/me', (req, res) => {
    if (!req.session.user) {
        return res.json({ loggedIn: false });
    }

    return res.json({
        loggedIn: true,
        user: req.session.user
    });
});



app.get('/api/cart', requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;

    const [items] = await pool.query(`
      SELECT
        cart_items.id AS cart_id,
        menu.id AS menu_item_id,
        menu.name,
        menu.price AS base_price,
        menu.image,
        menu.description,
        menu.available,

        cart_items.quantity,
        cart_items.selected_variant,
        cart_items.selected_modifiers,
        cart_items.unit_price,

        (cart_items.unit_price * cart_items.quantity) AS subtotal

      FROM cart_items

      INNER JOIN menu
        ON cart_items.menu_item_id = menu.id

      WHERE cart_items.user_id = ?

      ORDER BY cart_items.created_at DESC
    `, [userId]);

    // Convert JSON fields and prices
    const formattedItems = items.map(item => {

      const parseJSON = (value, fallback) => {
        if (!value) return fallback;

        if (typeof value === 'object') {
          return value;
        }

        try {
          return JSON.parse(value);
        } catch {
          return fallback;
        }
      };

      return {
        ...item,

        base_price: Number(item.base_price),
        unit_price: Number(item.unit_price),
        quantity: Number(item.quantity),
        subtotal: Number(item.subtotal),

        selected_variant: parseJSON(
          item.selected_variant,
          null
        ),

        selected_modifiers: parseJSON(
          item.selected_modifiers,
          []
        )
      };
    });

    // Calculate total cart price
    const total = formattedItems.reduce(
      (sum, item) => sum + item.subtotal,
      0
    );

    // Calculate total quantity
    const count = formattedItems.reduce(
      (sum, item) => sum + item.quantity,
      0
    );

    return res.json({
      items: formattedItems,
      total,
      count
    });

  } catch (error) {
    console.error('Get cart error:', error);

    return res.status(500).json({
      error: 'حدث خطأ أثناء جلب السلة'
    });
  }
});





app.post('/api/cart/add', async (req, res) => {
  try {
    const { itemId, variant, modifiers = [] } = req.body;

    const menuItemId = Number(itemId);

    if (!Number.isInteger(menuItemId) || menuItemId <= 0) {
      return res.status(400).json({
        error: 'رقم المنتج غير صحيح'
      });
    }

    if (!Array.isArray(modifiers)) {
      return res.status(400).json({
        error: 'بيانات الإضافات غير صحيحة'
      });
    }

    // Get product from database
    const [menuItems] = await pool.query(
      `SELECT id, name, price, available, variants, modifiers
       FROM menu
       WHERE id = ? AND available = 1`,
      [menuItemId]
    );

    if (menuItems.length === 0) {
      return res.status(404).json({
        error: 'المنتج غير موجود أو غير متوفر'
      });
    }

    const menuItem = menuItems[0];

    // Parse JSON fields
    const availableVariants = Array.isArray(menuItem.variants)
      ? menuItem.variants
      : JSON.parse(menuItem.variants || '[]');

    const availableModifiers = Array.isArray(menuItem.modifiers)
      ? menuItem.modifiers
      : JSON.parse(menuItem.modifiers || '[]');

    // Validate selected variant
    let selectedVariant = null;

    if (variant) {
      selectedVariant = availableVariants.find(
        item => item.name === variant.name
      );

      if (!selectedVariant) {
        return res.status(400).json({
          error: 'الحجم المختار غير متوفر'
        });
      }
    }

    // Validate selected modifiers
    const selectedModifiers = [];

    for (const modifier of modifiers) {
      const availableModifier = availableModifiers.find(
        item => item.name === modifier.name
      );

      if (!availableModifier) {
        return res.status(400).json({
          error: `الإضافة ${modifier.name} غير متوفرة`
        });
      }

      // Prevent duplicate modifiers
      if (selectedModifiers.some(
        item => item.name === availableModifier.name
      )) {
        return res.status(400).json({
          error: 'لا يمكن تكرار نفس الإضافة'
        });
      }

      selectedModifiers.push({
        name: availableModifier.name,
        price: Number(availableModifier.price)
      });
    }

    // Calculate price using database values only
    const basePrice = Number(menuItem.price);

    const variantPrice = selectedVariant
      ? Number(selectedVariant.priceDelta)
      : 0;

    const modifiersPrice = selectedModifiers.reduce(
      (sum, item) => sum + Number(item.price),
      0
    );

    const unitPrice = basePrice + variantPrice + modifiersPrice;

    // Save selected options
    const variantToSave = selectedVariant
      ? {
          name: selectedVariant.name,
          priceDelta: Number(selectedVariant.priceDelta)
        }
      : null;

    // Generate unique configuration key
    const configurationKey = crypto
      .createHash('sha256')
      .update(JSON.stringify({
        variant: variantToSave,
        modifiers: selectedModifiers
      }))
      .digest('hex');

    // Logged-in user
    if (req.session.user) {
      const userId = req.session.user.id;

      await pool.query(`
        INSERT INTO cart_items (
          user_id,
          menu_item_id,
          quantity,
          selected_variant,
          selected_modifiers,
          unit_price,
          configuration_key
        )
        VALUES (?, ?, 1, ?, ?, ?, ?)

        ON DUPLICATE KEY UPDATE
          quantity = quantity + 1,
          updated_at = CURRENT_TIMESTAMP
      `, [
        userId,
        menuItemId,
        JSON.stringify(variantToSave),
        JSON.stringify(selectedModifiers),
        unitPrice,
        configurationKey
      ]);

      return res.json({
        success: true,
        message: 'تمت إضافة المنتج إلى السلة'
      });
    }

    // Guest cart
    if (!req.session.guestCart) {
      req.session.guestCart = [];
    }

    const existingItem = req.session.guestCart.find(
      item =>
        item.itemId === menuItemId &&
        item.configurationKey === configurationKey
    );

    if (existingItem) {
      existingItem.quantity += 1;
    } else {
      req.session.guestCart.push({
        itemId: menuItemId,
        quantity: 1,
        variant: variantToSave,
        modifiers: selectedModifiers,
        unitPrice,
        configurationKey
      });
    }

    return res.json({
      success: true,
      message: 'تمت إضافة المنتج إلى السلة'
    });

  } catch (error) {
    console.error('Add to cart error:', error);

    return res.status(500).json({
      error: 'حدث خطأ أثناء إضافة المنتج للسلة'
    });
  }
});



app.get('/api/cart/count', async (req, res) => {
  try {

   
    if (!req.session.user) {
      const guestCart = req.session.guestCart || [];

      const count = guestCart.reduce(
        (total, item) => total + Number(item.quantity || 0),
        0
      );

      return res.json({ count });
    }

    
    const userId = req.session.user.id;

    const [[result]] = await pool.query(
      `SELECT COALESCE(SUM(quantity), 0) AS count
       FROM cart_items
       WHERE user_id = ?`,
      [userId]
    );

    return res.json({
      count: Number(result.count)
    });

  } catch (error) {
    console.error('Cart count error:', error);

    return res.status(500).json({
      error: 'حدث خطأ أثناء جلب عدد المنتجات'
    });
  }
});



app.patch('/api/cart/update', requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;
    const { cartId, quantity } = req.body;

    if (
      !Number.isInteger(Number(cartId)) ||
      Number(cartId) <= 0 ||
      !Number.isInteger(quantity) ||
      quantity < 1
    ) {
      return res.status(400).json({
        error: 'بيانات المنتج أو الكمية غير صحيحة'
      });
    }

    const [existingItem] = await pool.query(
      `SELECT id FROM cart_items
       WHERE id = ? AND user_id = ?`,
      [Number(cartId), userId]
    );

    if (existingItem.length === 0) {
      return res.status(404).json({
        error: 'المنتج غير موجود في السلة'
      });
    }

    await pool.query(
      `UPDATE cart_items
       SET quantity = ?
       WHERE id = ? AND user_id = ?`,
      [quantity, Number(cartId), userId]
    );

    return res.json({
      success: true,
      message: 'تم تحديث كمية المنتج بنجاح'
    });

  } catch (error) {
    console.error('Update cart error:', error);

    return res.status(500).json({
      error: 'حدث خطأ أثناء تحديث السلة'
    });
  }
});


// ==========================================
// Remove Item From Cart
// ==========================================

app.delete('/api/cart/remove/:cartId', requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;
    const cartId = Number(req.params.cartId);

    if (!Number.isInteger(cartId) || cartId <= 0) {
      return res.status(400).json({
        error: 'رقم المنتج غير صحيح'
      });
    }

    const [result] = await pool.query(
      `DELETE FROM cart_items
       WHERE id = ? AND user_id = ?`,
      [cartId, userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        error: 'المنتج غير موجود في السلة'
      });
    }

    return res.json({
      success: true,
      message: 'تم حذف المنتج من السلة'
    });

  } catch (error) {
    console.error('Remove cart item error:', error);

    return res.status(500).json({
      error: 'حدث خطأ أثناء حذف المنتج'
    });
  }
});


// ---------- Settings ----------
app.get('/api/settings', async (req, res) => {
  try { res.json(await getSettings()); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/settings', requireAdmin, async (req, res) => {
  try {
    for (const [key, value] of Object.entries(req.body || {})) {
      await setSetting(key, value);
    }
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ---------- Categories ----------
app.get('/api/categories', requireAdmin, async (req, res) => {
  try { res.json(await getCategories()); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/categories/public', async (req, res) => {
  try { res.json(await getCategories()); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/categories', requireAdmin, async (req, res) => {
  try {
    const { name, image = '', bg_color = '#fdfaf3', bg_image = '', description = '', sort_order = 0 } = req.body;
    if (!name) return res.status(400).json({ error: 'اسم الفئة مطلوب' });
    const [info] = await pool.query(
      'INSERT INTO categories (name, image, bg_color, bg_image, description, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
      [name.trim(), image, bg_color, bg_image, description, Number(sort_order) || 0]
    );
    res.json({ id: info.insertId });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'الفئة موجودة' });
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/categories/:id', requireAdmin, async (req, res) => {
  try {
    const { name, image, bg_color, bg_image, description, sort_order } = req.body;
    const [rows] = await pool.query('SELECT * FROM categories WHERE id = ?', [req.params.id]);
    const current = rows[0];
    if (!current) return res.status(404).json({ error: 'غير موجودة' });

    const newName = name ?? current.name;
    if (newName !== current.name) {
      await pool.query('UPDATE menu SET category = ? WHERE category = ?', [newName, current.name]);
    }

    await pool.query(
      'UPDATE categories SET name=?, image=?, bg_color=?, bg_image=?, description=?, sort_order=? WHERE id=?',
      [
        newName,
        image ?? current.image,
        bg_color ?? current.bg_color,
        bg_image ?? current.bg_image,
        description ?? current.description,
        sort_order != null ? Number(sort_order) : current.sort_order,
        req.params.id
      ]
    );
    res.json({ ok: true });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'الاسم موجود' });
    res.status(500).json({ error: e.message });
  }
});

app.delete('/api/categories/:id', requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT name FROM categories WHERE id = ?', [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: 'غير موجودة' });

    const [[count]] = await pool.query('SELECT COUNT(*) as c FROM menu WHERE category = ?', [rows[0].name]);
    if (count.c > 0) {
      return res.status(400).json({ error: `الفئة فيها ${count.c} صنف. احذف الأصناف أولاً.` });
    }

    await pool.query('DELETE FROM categories WHERE id = ?', [req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ---------- Menu ----------
app.get('/api/menu', requireAdmin, async (req, res) => {
  try { res.json(await getMenu(false)); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/menu/public', async (req, res) => {
  try {
    const menu = await getMenu(true);
    res.json(menu.map(({ available, ...rest }) => rest));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/menu', requireAdmin, async (req, res) => {
  try {
    const {
      name, price, category, description = '', image = '',
      variants = [], modifiers = [], allergens = '',
      is_spicy = false, is_vegetarian = false,
      available = true, sort_order = 0
    } = req.body;

    if (!name || !price || !category) return res.status(400).json({ error: 'الاسم والسعر والفئة مطلوبة' });

    const [info] = await pool.query(
      `INSERT INTO menu (name, price, category, description, image, variants, modifiers, allergens, is_spicy, is_vegetarian, available, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name.trim(), Number(price), category, description, image,
        JSON.stringify(variants), JSON.stringify(modifiers),
        allergens, is_spicy ? 1 : 0, is_vegetarian ? 1 : 0,
        available ? 1 : 0, Number(sort_order) || 0
      ]
    );
    embedCache = null;
    res.json({ id: info.insertId });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/menu/:id', requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM menu WHERE id = ?', [req.params.id]);
    const current = rows[0];
    if (!current) return res.status(404).json({ error: 'غير موجود' });

    const {
      name, price, category, description, image,
      variants, modifiers, allergens,
      is_spicy, is_vegetarian, available, sort_order
    } = req.body;

    await pool.query(
      `UPDATE menu SET name=?, price=?, category=?, description=?, image=?, variants=?, modifiers=?, allergens=?, is_spicy=?, is_vegetarian=?, available=?, sort_order=? WHERE id=?`,
      [
        name ?? current.name,
        price != null ? Number(price) : current.price,
        category ?? current.category,
        description ?? current.description,
        image ?? current.image,
        variants != null ? JSON.stringify(variants) : current.variants,
        modifiers != null ? JSON.stringify(modifiers) : current.modifiers,
        allergens ?? current.allergens,
        is_spicy != null ? (is_spicy ? 1 : 0) : current.is_spicy,
        is_vegetarian != null ? (is_vegetarian ? 1 : 0) : current.is_vegetarian,
        available != null ? (available ? 1 : 0) : current.available,
        sort_order != null ? Number(sort_order) : current.sort_order,
        req.params.id
      ]
    );
    embedCache = null;
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/menu/:id', requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM menu WHERE id = ?', [req.params.id]);
    embedCache = null;
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ---------- Upload ----------
app.post('/api/upload', requireAdmin, upload.single('image'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'ما في صورة' });
  res.json({ url: '/uploads/' + req.file.filename });
});

app.post('/api/upload/scan', requireAdmin, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'ما في صورة' });
    const base64 = fs.readFileSync(req.file.path).toString('base64');
    const prompt = `حلل صورة المنيو. استخرج كل الأصناف. أعد JSON: {"items":[{"name":"","price":0,"category":"","desc":""}]}`;
    const raw = await ollamaVision(prompt, base64);

    let parsed;
    try { parsed = JSON.parse(raw); }
    catch {
      const match = raw.match(/\{[\s\S]*\}/);
      parsed = match ? JSON.parse(match[0]) : { items: [] };
    }
    res.json(parsed);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'فشل التحليل', items: [] });
  }
});

// ---------- Orders ----------



app.post('/api/orders', requireLogin, async (req, res) => {
  let connection;

  try {
    const userId = req.session.user.id;

    const {
      customerName,
      customerPhone,
      deliveryArea,
      deliveryAddress,
      notes
    } = req.body;

    if (
      !customerName?.trim() ||
      !customerPhone?.trim() ||
      !deliveryArea?.trim() ||
      !deliveryAddress?.trim()
    ) {
      return res.status(400).json({
        error: 'يرجى تعبئة جميع بيانات التوصيل المطلوبة'
      });
    }

    const settings = await getSettings();

    const allowedAreas = String(settings.deliveryAreas || '')
      .split(/[,،]/)
      .map(area => area.trim())
      .filter(Boolean);

    if (!allowedAreas.includes(deliveryArea.trim())) {
      return res.status(400).json({
        error: 'منطقة التوصيل غير متاحة'
      });
    }

    const deliveryFee = Number(settings.deliveryFee) || 0;
    const minOrder = Number(settings.minOrder) || 0;

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [cartRows] = await connection.query(`
      SELECT
        cart_items.id AS cart_id,
        cart_items.menu_item_id,
        cart_items.quantity,
        cart_items.selected_variant,
        cart_items.selected_modifiers,
        menu.name,
        menu.price,
        menu.available,
        menu.variants,
        menu.modifiers

      FROM cart_items

      INNER JOIN menu
        ON cart_items.menu_item_id = menu.id

      WHERE cart_items.user_id = ?

      ORDER BY cart_items.created_at ASC

      FOR UPDATE
    `, [userId]);

    if (cartRows.length === 0) {
      await connection.rollback();

      return res.status(400).json({
        error: 'سلتك فارغة حالياً'
      });
    }

    const parseJSON = (value, fallback) => {
      if (value == null || value === '') return fallback;
      if (typeof value === 'object') return value;

      try {
        return JSON.parse(value);
      } catch {
        return fallback;
      }
    };

    const orderItems = [];
    let subtotal = 0;

    for (const item of cartRows) {
      if (Number(item.available) !== 1) {
        throw new Error(`المنتج ${item.name} غير متوفر حالياً`);
      }

      const quantity = Number(item.quantity);
      const basePrice = Number(item.price);

      if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        !Number.isFinite(basePrice) ||
        basePrice < 0
      ) {
        throw new Error('بيانات أحد المنتجات غير صحيحة');
      }

      const availableVariants = parseJSON(item.variants, []);
      const availableModifiers = parseJSON(item.modifiers, []);

      if (
        !Array.isArray(availableVariants) ||
        !Array.isArray(availableModifiers)
      ) {
        throw new Error(`تعذر التحقق من خيارات المنتج ${item.name}`);
      }

      const storedVariant = parseJSON(
        item.selected_variant,
        null
      );

      const storedModifiers = parseJSON(
        item.selected_modifiers,
        []
      );

      if (!Array.isArray(storedModifiers)) {
        throw new Error('بيانات إضافات أحد المنتجات غير صحيحة');
      }

      let selectedVariant = null;
      let variantPrice = 0;

      if (storedVariant) {
        selectedVariant = availableVariants.find(
          variant => variant.name === storedVariant.name
        );

        if (!selectedVariant) {
          throw new Error(`الحجم المختار لمنتج ${item.name} لم يعد متوفراً`);
        }

        variantPrice = Number(selectedVariant.priceDelta);

        if (!Number.isFinite(variantPrice)) {
          throw new Error('سعر الحجم غير صحيح');
        }

        selectedVariant = {
          name: selectedVariant.name,
          priceDelta: variantPrice
        };
      }

      const selectedModifiers = [];
      const usedModifiers = new Set();

      for (const modifier of storedModifiers) {
        const availableModifier = availableModifiers.find(
          option => option.name === modifier.name
        );

        if (!availableModifier) {
          throw new Error(`إحدى إضافات ${item.name} لم تعد متوفرة`);
        }

        if (usedModifiers.has(availableModifier.name)) {
          throw new Error('توجد إضافة مكررة في أحد المنتجات');
        }

        const modifierPrice = Number(availableModifier.price);

        if (!Number.isFinite(modifierPrice)) {
          throw new Error('سعر إحدى الإضافات غير صحيح');
        }

        usedModifiers.add(availableModifier.name);

        selectedModifiers.push({
          name: availableModifier.name,
          price: modifierPrice
        });
      }

      const modifiersPrice = selectedModifiers.reduce(
        (sum, modifier) => sum + modifier.price,
        0
      );

      const unitPrice = basePrice + variantPrice + modifiersPrice;
      const itemSubtotal = unitPrice * quantity;

      subtotal += itemSubtotal;

      orderItems.push({
        menu_item_id: Number(item.menu_item_id),
        name: item.name,
        quantity,
        selected_variant: selectedVariant,
        selected_modifiers: selectedModifiers,
        unit_price: unitPrice,
        subtotal: itemSubtotal
      });
    }

    if (subtotal < minOrder) {
      throw new Error(
        `الحد الأدنى للطلب هو ${minOrder} ${settings.currency || 'شيكل'}`
      );
    }

    const total = subtotal + deliveryFee;

    const customerAddress =
      `${deliveryArea.trim()} - ${deliveryAddress.trim()}`;

    const [result] = await connection.query(`
      INSERT INTO orders (
        items,
        total,
        status,
        customer_name,
        customer_phone,
        customer_address,
        notes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [
      JSON.stringify(orderItems),
      total,
      'جديد',
      customerName.trim(),
      customerPhone.trim(),
      customerAddress,
      String(notes || '').trim()
    ]);

    await connection.query(
      'DELETE FROM cart_items WHERE user_id = ?',
      [userId]
    );

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: 'تم تأكيد طلبك بنجاح',
      orderId: result.insertId,
      subtotal,
      deliveryFee,
      total
    });

  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    console.error('Create order error:', error);

    return res.status(400).json({
      error: error.message || 'حدث خطأ أثناء تأكيد الطلب'
    });

  } finally {
    if (connection) {
      connection.release();
    }
  }
});

app.get('/api/orders', requireAdmin, async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM orders ORDER BY created_at DESC LIMIT 200');
    res.json(rows.map(r => ({
      ...r,
      items: typeof r.items === 'string' ? JSON.parse(r.items) : r.items,
      total: parseFloat(r.total)
    })));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.patch('/api/orders/:id', requireAdmin, async (req, res) => {
  try {
    const allowed = ['status', 'notes'];
    const updates = [];
    const values = [];
    for (const key of allowed) {
      if (req.body[key] != null) { updates.push(`${key} = ?`); values.push(req.body[key]); }
    }
    if (!updates.length) return res.json({ ok: true });
    values.push(req.params.id);
    await pool.query(`UPDATE orders SET ${updates.join(', ')} WHERE id = ?`, values);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/orders/:id', requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM orders WHERE id = ?', [req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ---------- Knowledge ----------
app.get('/api/knowledge', requireAdmin, async (req, res) => {
  try { res.json(await getKnowledge()); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/knowledge', requireAdmin, async (req, res) => {
  try {
    const { question = '', answer, category = 'عام', sort_order = 0 } = req.body;
    if (!answer) return res.status(400).json({ error: 'الجواب مطلوب' });
    const [info] = await pool.query(
      'INSERT INTO knowledge (question, answer, category, sort_order) VALUES (?, ?, ?, ?)',
      [question, answer, category, Number(sort_order) || 0]
    );
    res.json({ id: info.insertId });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/knowledge/:id', requireAdmin, async (req, res) => {
  try {
    const { question, answer, category, sort_order } = req.body;
    const [rows] = await pool.query('SELECT * FROM knowledge WHERE id = ?', [req.params.id]);
    const current = rows[0];
    if (!current) return res.status(404).json({ error: 'غير موجود' });

    await pool.query(
      'UPDATE knowledge SET question=?, answer=?, category=?, sort_order=? WHERE id=?',
      [
        question ?? current.question,
        answer ?? current.answer,
        category ?? current.category,
        sort_order != null ? Number(sort_order) : current.sort_order,
        req.params.id
      ]
    );
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/knowledge/:id', requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM knowledge WHERE id = ?', [req.params.id]);
    res.json({ ok: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ---------- Chat (Voice Order Assistant) ----------
app.post('/api/chat', async (req, res) => {
  const { message, order: currentOrder = [], customer } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'الرسالة فارغة' });
  }

  try {
    const menu = await getMenu(true);
    const settings = await getSettings();

    const relevantIds = await semanticSearch(message, 8);
    const systemPrompt = buildOrderPrompt({ menu, currentOrder, settings, relevantIds });

    const raw = await ollamaChat(systemPrompt, message, {
      format: 'json',
      temperature: 0.05,
      num_predict: 250
    });

    let parsed;
    try { parsed = JSON.parse(raw); }
    catch {
      const match = raw.match(/\{[\s\S]*\}/);
      parsed = match ? JSON.parse(match[0]) : {
        reply: raw || 'عذراً.',
        order: currentOrder,
        action: 'info',
        finalized: false
      };
    }

    // تنظيف الطلب + التحقق
    const cleanOrder = [];
    if (Array.isArray(parsed.order)) {
      for (const item of parsed.order) {
        const qty = Math.max(0, parseInt(item.qty) || 0);
        if (!qty) continue;
        const wanted = String(item.name || '').trim();
        if (!wanted) continue;

        let found = menu.find(m => m.name === wanted);
        if (!found) found = menu.find(m => m.name.includes(wanted) || wanted.includes(m.name));
        if (!found) continue;

        let price = found.price;
        let variant = item.variant || null;
        let notes = String(item.notes || '').trim();

        if (found.variants.length && variant) {
          const v = found.variants.find(x => x.name === variant);
          if (v) price += (v.priceDelta || 0);
          else { variant = null; price = found.price; }
        } else if (!found.variants.length) {
          variant = null;
        }

        cleanOrder.push({ name: found.name, qty, price, variant, notes });
      }
    }

    if (parsed.action === 'ask' || parsed.action === 'info') {
      parsed.order = currentOrder;
    } else {
      parsed.order = cleanOrder;
    }
    parsed.total = parsed.order.reduce((s, i) => s + i.qty * i.price, 0);

    if (parsed.finalized && parsed.order.length) {
      const phone = String(customer?.phone || '').trim();
      const address = String(customer?.address || '').trim();

      if (!phone || !address) {
        parsed.finalized = false;
        parsed.requiresInfo = true;
        parsed.reply = parsed.reply || 'قبل ما نسلم الطلب، بدنا رقمك وعنوانك.';
      } else {
        const [info] = await pool.query(
          'INSERT INTO orders (items, total, status, customer_name, customer_phone, customer_address, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [
            JSON.stringify(parsed.order),
            parsed.total,
            'جديد',
            String(customer?.name || '').trim(),
            phone,
            address,
            String(customer?.notes || '').trim()
          ]
        );

        parsed.savedOrderId = info.insertId;
        parsed.finalized = true;

        broadcast('new-order', {
          id: info.insertId,
          items: parsed.order,
          total: parsed.total,
          customer_name: String(customer?.name || '').trim(),
          customer_phone: phone,
          customer_address: address,
          notes: String(customer?.notes || '').trim(),
          status: 'جديد'
        });
      }
    }

    res.json(parsed);
  } catch (err) {
    console.error('\n❌ /api/chat:', err.message);

    let hint = 'تأكد إن Ollama شغال';
    if (err.message?.includes('fetch failed')) hint = 'Ollama ما شغال. شغّل: ollama serve';
    else if (err.name === 'AbortError') hint = 'الموديل أخذ وقت طويل، جرّب طلب أبسط';
    else if (err.message?.includes('ECONNREFUSED')) hint = 'MySQL ما شغال';

    res.status(500).json({
      reply: 'عذراً: ' + hint,
      order: currentOrder,
      action: 'info',
      finalized: false
    });
  }
});

// ---------- Support Chat (Floating Assistant) ----------
app.post('/api/support/chat', async (req, res) => {
  const { message, history = [] } = req.body || {};
  if (!message || !String(message).trim()) {
    return res.status(400).json({ error: 'الرسالة فارغة' });
  }

  try {
    const menu = await getMenu(true);
    const settings = await getSettings();
    const knowledge = await getKnowledge();

    const relevantItemIds = await semanticSearch(message, 5);
    const relevantItems = menu.filter(m => relevantItemIds.includes(m.id));

    const relevantFAQ = await searchFAQ(message, knowledge, 3);
    const allFAQ = knowledge.length <= 15 ? knowledge : [];

    const prompt = buildSupportPrompt({
      menu, settings, knowledge: allFAQ,
      relevantItems, relevantFAQ, history
    });

    const reply = await ollamaSupportChat(prompt, message, history);

    res.json({ reply: reply || 'عذراً، ما فهمت سؤالك.' });
  } catch (err) {
    console.error('\n❌ /api/support/chat:', err.message);

    let hint = 'تأكد إن Ollama شغال';
    if (err.message?.includes('fetch failed')) hint = 'Ollama ما شغال';
    else if (err.name === 'AbortError') hint = 'جرّب سؤال أبسط';

    res.status(500).json({ reply: 'عذراً: ' + hint });
  }
});

// مسار لوحة التحكم
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// ============================================================
// 10) Warmup
// ============================================================
async function warmup() {
  console.log('   🔥 تسخين الموديلات...');
  try {
    await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: CHAT_MODEL, stream: false, keep_alive: '60m',
        messages: [{ role: 'user', content: 'مرحبا' }],
        options: { num_predict: 3 }
      })
    });
    console.log('   ✅ command-r7b جاهز');
  } catch (e) {
    console.warn('   ⚠️ warmup chat فشل:', e.message);
  }
  try {
    await ollamaEmbed('تسخين');
    console.log('   ✅ nomic-embed جاهز');
  } catch (e) {
    console.warn('   ⚠️ warmup embed فشل:', e.message);
  }
}

// ============================================================
// 11) Boot
// ============================================================
async function boot() {
  console.log('\n🍽️  Restaurant Voice AI\n');
  console.log('⏳ جاري الاتصال بـ MySQL...');

  try {
    await connectDatabase();
    console.log('   ✅ كل شي جاهز\n');
  } catch (e) {
    console.error('\n❌ فشل الاتصال بـ MySQL!');
    console.error('   تأكد:');
    console.error('   1. XAMPP → Start MySQL');
    console.error('   2. إعدادات .env صحيحة');
    console.error('   الخطأ:', e.message, '\n');
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`✅ السيرفر شغال: http://localhost:${PORT}`);
    console.log(`🔐 لوحة التحكم: http://localhost:${PORT}/admin\n`);
    warmup();
    setTimeout(() => { buildEmbeddings().catch(() => {}); }, 2000);
  });

  function shutdown(signal) {
    console.log(`\n⏹️  استلمت ${signal}، جاري الإغلاق...`);
    server.close(() => {
      pool.end().then(() => process.exit(0)).catch(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 3000);
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('uncaughtException', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`\n❌ البورت ${PORT} محجوز.`);
      console.error(`   شغّل: taskkill /F /IM node.exe\n`);
      process.exit(1);
    }
    console.error('❌ خطأ:', err);
  });
}

boot();


app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({
      success: false,
      error: 'API endpoint not found'
    });
  }

  res.status(404).sendFile(
    path.join(__dirname, 'public/errors/404.html')
  );
});
