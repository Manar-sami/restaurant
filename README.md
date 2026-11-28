# 🍽️ Restaurant Voice AI

> نظام ذكي لطلب الطعام بالصوت في المطاعم باستخدام الذكاء الاصطناعي

![Node.js](https://img.shields.io/badge/Node.js-18%2B-green)
![MySQL](https://img.shields.io/badge/MySQL-8.0-blue)
![Ollama](https://img.shields.io/badge/Ollama-Local-orange)
![License](https://img.shields.io/badge/License-MIT-yellow)

---

## 📖 نبذة عن المشروع

**Restaurant Voice AI** هو نظام ويب متكامل يسمح لعملاء المطعم بطلب الطعام **بالصوت** باللغة العربية، باستخدام تقنيات الذكاء الاصطناعي المحلية. النظام يفهم الطلب، يحلله، يعدّله عند الحاجة، ويرد على العميل بصوت بشري — كل ذلك بدون أي خدمة سحابية مدفوعة.

---

## ✨ الميزات الرئيسية

### 🎙️ للعملاء
- **طلب صوتي بالعربي** (عامية أو فصحى)
- **رد صوتي فوري** من المساعد الذكي
- **فهم ذكي للطلب** وتعديله (زيادة / نقصان / حذف)
- **أسئلة ذكية** عند عدم وضوح النوع المطلوب
- **سلة تفاعلية** مع عرض الأسعار لحظياً
- **الطلب بالكتابة** كخيار بديل عن الصوت
- **معلومات تسليم إلزامية** (الهاتف + العنوان)

### 👨‍💼 لصاحب المطعم
- **لوحة تحكم مخفية** على `/admin`
- **إشعارات فورية** مع صوت لما ييجي طلب جديد
- **إدارة كاملة للقائمة** (إضافة / تعديل / حذف)
- **إدارة الطلبات** مع تغيير الحالة
- **إدارة الإعدادات** (اسم المطعم، الشعار، العنوان...)
- **رفع صور المنيو** وتحليلها تلقائياً بالـ AI

### 🧠 ميزات ذكية
- **بحث دلالي** يفهم المرادفات واللهجات
- **تحقق صارم** من الأسعار والأصناف (منع الهلوسة)
- **تعديل ذكي** للسلة بدون فقدان الطلب
- **دعم الأنواع** (صغير/وسط/كبير، صاج/عربي/صحن...)

---

## 🛠️ التقنيات المستخدمة

| الطبقة | التقنية | الغرض |
|--------|---------|-------|
| **Frontend** | HTML5 + CSS3 + JavaScript | واجهة المستخدم |
| **Backend** | Node.js + Express | سيرفر API |
| **Database** | MySQL 8 | تخزين البيانات |
| **AI Model** | Ollama + command-r7b-arabic | الفهم والرد |
| **Vision Model** | Ollama + llava:7b | تحليل صور المنيو |
| **Embeddings** | Ollama + nomic-embed-text | البحث الدلالي |
| **Voice Input** | Web Speech API | تحويل الصوت لنص |
| **Voice Output** | Speech Synthesis API | تحويل النص لصوت |
| **Real-time** | Server-Sent Events (SSE) | إشعارات فورية |
| **Auth** | express-session | جلسات الأدمن |

---

## 📁 هيكل المشروع

```
restaurant-voice-ai/
├── package.json              # إعدادات المشروع والمكتبات
├── .env                      # متغيرات البيئة (سري)
├── .gitignore                # ملفات مستثناة من Git
├── README.md                 # هذا الملف
├── database.sql              # سكيما الداتابيس (مرجعي)
├── server.js                 # السيرفر الرئيسي (Backend)
│
├── uploads/                  # الصور المرفوعة من الأدمن
│
└── public/                   # الملفات العامة (Frontend)
    ├── index.html            # واجهة العملاء
    ├── style.css             # أنماط واجهة العملاء
    ├── app.js                # منطق واجهة العملاء
    ├── admin.html            # لوحة التحكم
    ├── admin.css             # أنماط لوحة التحكم
    └── admin.js              # منطق لوحة التحكم
```

---

## ⚙️ المتطلبات

قبل التشغيل، تأكد من تثبيت:

| # | البرنامج | الرابط |
|---|----------|--------|
| 1 | **Node.js v18+** | https://nodejs.org |
| 2 | **XAMPP** (يحتوي MySQL) | https://www.apachefriends.org |
| 3 | **Ollama** | https://ollama.com |

### الموديلات المطلوبة من Ollama

```bash
ollama pull command-r7b-arabic:latest
ollama pull llava:7b
ollama pull nomic-embed-text:latest
```

### التحقق من الموديلات

```bash
ollama list
```

يجب أن تشاهد الموديلات الثلاثة.

---

## 🚀 التثبيت والتشغيل

### 1️⃣ استنساخ/إنشاء المشروع

```bash
cd C:\Users\ahmad\Desktop
mkdir restaurant-voice-ai
cd restaurant-voice-ai
```

### 2️⃣ تثبيت المكتبات

```bash
npm install
```

### 3️⃣ إعداد ملف `.env`

أنشئ ملف `.env` في جذر المشروع:

```env
# السيرفر
PORT=3000

# MySQL
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=restaurant_voice_ai

# Ollama
OLLAMA_URL=http://localhost:11434
CHAT_MODEL=command-r7b-arabic:latest
VISION_MODEL=llava:7b
EMBED_MODEL=nomic-embed-text:latest

# الأمان
SESSION_SECRET=restaurant-voice-ai-secret-key-2024
```

> **ملاحظة:** إذا كنت تستخدم XAMPP بدون كلمة مرور، اترك `DB_PASSWORD=` فاضي.

### 4️⃣ تشغيل MySQL

افتح **XAMPP Control Panel** واضغط **Start** جانب **MySQL** حتى يصبح أخضر ✅

### 5️⃣ تشغيل Ollama

Ollama يعمل تلقائياً كخدمة بعد التثبيت. للتحقق:

```bash
curl http://localhost:11434
```

يجب أن يرد: `Ollama is running`

إذا لم يعمل:
```bash
ollama serve
```

### 6️⃣ تشغيل السيرفر

```bash
npm start
```

ستشاهد:

```
🍽️  Restaurant Voice AI

⏳ جاري الاتصال بـ MySQL...
   ✅ قاعدة البيانات "restaurant_voice_ai" جاهزة
   ✅ الجداول جاهزة
   ✅ القائمة الأولية أضيفت (16 صنف)
   ✅ الإعدادات الافتراضية أضيفت
   ✅ الأدمن أضيف
   ✅ كل شي جاهز

✅ السيرفر شغال: http://localhost:3000
🔐 لوحة التحكم: http://localhost:3000/admin

   🔥 جاري تسخين الموديلات...
   ✅ command-r7b جاهز
   ✅ nomic-embed جاهز
```

---

## 🌐 الروابط

| الواجهة | الرابط |
|---------|--------|
| 🍽️ واجهة العملاء | http://localhost:3000 |
| 🔐 لوحة التحكم | http://localhost:3000/admin |
| 📊 phpMyAdmin | http://localhost/phpmyadmin |

---

## 🔑 بيانات الدخول

| | |
|---|---|
| **البريد الإلكتروني** | `admin@alsham.com` |
| **كلمة المرور** | `Dania123` |

> ⚠️ يمكن تغييرها من جدول `admin` في الداتابيس.

---

## 📖 طريقة الاستخدام

### 👤 كعميل

1. افتح http://localhost:3000
2. اضغط زر **المايك** 🎙️
3. احكي طلبك، مثال:
   - **"بدي برغرين دجاج وكولا"**
   - **"بدي بيتزا"** (رح يسألك عن النوع والحجم)
   - **"أضفلي حمص"**
   - **"بدل الكولا خليها 2"**
   - **"احذف الحمص"**
   - **"شو طلبي؟"**
   - **"خلص سلم الأوردر"**
4. ادخل معلومات التسليم (الهاتف + العنوان)
5. تأكد التسليم → الطلب يوصل للمطعم فوراً

### 👨‍💼 كصاحب مطعم

1. افتح http://localhost:3000/admin
2. سجّل دخول بالإيميل وكلمة المرور
3. **الطلبات:** تشوفها لحظياً مع صوت إشعار
4. **القائمة:** تضيف/تعدل/تحذف الأصناف
5. **الإعدادات:** تعدل معلومات المطعم
6. **مسح منيو:** ترفع صورة منيو لاستخراج الأصناف تلقائياً

---

## 🔌 API Endpoints

### 🔐 الأدمن

| Method | Endpoint | الوصف |
|--------|----------|-------|
| POST | `/api/admin/login` | تسجيل دخول |
| POST | `/api/admin/logout` | تسجيل خروج |
| GET | `/api/admin/me` | حالة الجلسة |

### 🍔 القائمة

| Method | Endpoint | الوصف |
|--------|----------|-------|
| GET | `/api/menu/public` | قائمة العملاء (متوفرة فقط) |
| GET | `/api/menu` | قائمة كاملة (أدمن) |
| POST | `/api/menu` | إضافة صنف |
| PUT | `/api/menu/:id` | تعديل صنف |
| DELETE | `/api/menu/:id` | حذف صنف |

### 📋 الطلبات

| Method | Endpoint | الوصف |
|--------|----------|-------|
| GET | `/api/orders` | كل الطلبات (أدمن) |
| PATCH | `/api/orders/:id` | تحديث حالة الطلب |
| DELETE | `/api/orders/:id` | حذف طلب |

### ⚙️ الإعدادات

| Method | Endpoint | الوصف |
|--------|----------|-------|
| GET | `/api/settings` | جلب الإعدادات |
| PUT | `/api/settings` | تحديث الإعدادات |

### 💬 المحادثة الذكية

| Method | Endpoint | الوصف |
|--------|----------|-------|
| POST | `/api/chat` | محادثة مع الـ AI |

**Body مثال:**
```json
{
  "message": "بدي برغرين دجاج",
  "order": [],
  "customer": {
    "name": "أحمد",
    "phone": "0599123456",
    "address": "رام الله، شارع الجامعة"
  }
}
```

### 📡 SSE - إشعارات فورية

| Method | Endpoint | الوصف |
|--------|----------|-------|
| GET | `/api/events` | قناة SSE للإشعارات |

### 📤 رفع الصور

| Method | Endpoint | الوصف |
|--------|----------|-------|
| POST | `/api/upload` | رفع صورة صنف |
| POST | `/api/upload/scan` | رفع صورة منيو لتحليلها |

---

## 🗄️ قاعدة البيانات

### 📊 الجداول

#### `menu` — الأصناف
| العمود | النوع | الوصف |
|--------|-------|-------|
| id | INT | معرّف |
| name | VARCHAR(255) | اسم الصنف |
| price | DECIMAL(10,2) | السعر |
| category | VARCHAR(100) | الفئة |
| description | TEXT | الوصف |
| available | TINYINT(1) | متوفر؟ |
| image | VARCHAR(500) | رابط الصورة |
| variants | JSON | الأنواع |
| created_at | TIMESTAMP | تاريخ الإنشاء |

#### `orders` — الطلبات
| العمود | النوع | الوصف |
|--------|-------|-------|
| id | INT | معرّف |
| items | JSON | الأصناف المطلوبة |
| total | DECIMAL(10,2) | المجموع |
| status | VARCHAR(50) | الحالة |
| customer_name | VARCHAR(255) | اسم العميل |
| customer_phone | VARCHAR(50) | هاتف العميل |
| customer_address | TEXT | عنوان العميل |
| notes | TEXT | ملاحظات |
| created_at | TIMESTAMP | تاريخ الطلب |
| updated_at | TIMESTAMP | آخر تحديث |

#### `settings` — الإعدادات
| العمود | النوع | الوصف |
|--------|-------|-------|
| key | VARCHAR(100) | المفتاح |
| value | TEXT | القيمة |

#### `admin` — الأدمن
| العمود | النوع | الوصف |
|--------|-------|-------|
| id | INT | معرّف (دائماً 1) |
| email | VARCHAR(255) | البريد |
| password | VARCHAR(255) | كلمة المرور |

### 💾 النسخ الاحتياطي

```bash
# تصدير
C:\xampp\mysql\bin\mysqldump.exe -u root restaurant_voice_ai > backup.sql

# استيراد
C:\xampp\mysql\bin\mysql.exe -u root restaurant_voice_ai < backup.sql
```

---

## 🧠 كيف يعمل الـ AI؟

### 1️⃣ استقبال الطلب
العميل يضغط المايك → Web Speech API يحول الصوت لنص عربي.

### 2️⃣ البحث الدلالي
```
نص العميل → nomic-embed-text → متجه
      ↓
مقارنة مع متجهات الأصناف (cosine similarity)
      ↓
أفضل 6 أصناف ذات صلة
```

### 3️⃣ بناء Prompt
السيرفر يبني System Prompt فيه:
- القائمة الكاملة
- الطلب الحالي
- الأصناف ذات الصلة
- قواعد صارمة + 5 أمثلة (Few-shot)

### 4️⃣ نداء الـ AI
```
command-r7b-arabic → يرجع JSON:
{
  "reply": "الرد بالعربي",
  "order": [...],
  "action": "add|remove|update|finalize|ask",
  "finalized": true/false
}
```

### 5️⃣ التحقق والتنظيف
Backend يتحقق من:
- كل صنف موجود بالقائمة الرسمية
- الأسعار صحيحة
- الأنواع متطابقة
- الكميات منطقية

### 6️⃣ الحفظ والبث
لو `finalized=true` → يُحفظ الطلب في MySQL → يُبث للأدمن عبر SSE.

---

## 🔒 الأمان

### ✅ المطبق حالياً
- جلسات محمية بـ `express-session`
- لوحة تحكم على مسار مخفي
- متغيرات البيئة في `.env`
- Backend validation صارم

### 🔧 للإنتاج (توصيات)
- تشفير كلمة المرور بـ `bcrypt`
- Rate limiting على `/api/chat`
- HTTPS عبر Let's Encrypt
- Helmet.js لرؤوس HTTP
- Backup تلقائي يومي

---

## 🐛 استكشاف الأخطاء

### ❌ خطأ: `Cannot find module ...`
**الحل:**
```bash
npm install
```

### ❌ خطأ: `ECONNREFUSED` مع MySQL
**الحل:**
- تأكد XAMPP Control Panel → MySQL أخضر
- تحقق من `.env`

### ❌ خطأ: `Ollama HTTP 404`
**الحل:**
```bash
ollama pull command-r7b-arabic:latest
```

### ❌ خطأ: `EADDRINUSE` (البورت محجوز)
**الحل:**
```bash
taskkill /F /IM node.exe
npm start
```

### ❌ AI ما يرد
**الحل:**
- تأكد Ollama شغال: `curl http://localhost:11434`
- تأكد الموديلات: `ollama list`

### ❌ الموديل بطيء
**الحل:**
- أول رد بطيء دائماً (تحميل الموديل)
- الردود التالية أسرع (30-60 ثانية على CPU)
- لو عندك GPU → أسرع بـ 10x

---

## 🚀 نشر على الإنترنت

| المكون | الخدمة | التكلفة |
|--------|--------|---------|
| Frontend | Vercel / Netlify | مجاني |
| Backend | Railway / Render | مجاني محدود |
| MySQL | PlanetScale / Railway | مجاني محدود |
| Ollama | سيرفر GPU | مدفوع |

---

## 📝 الترخيص

MIT License — يمكنك استخدامه، تعديله، وتوزيعه بحرية.

---

## 👨‍💻 المطور

** دانيه عواد أحمد خضير **
**مشروع تخرج جامعي**

---

## 🙏 شكر وتقدير

- **Ollama** — لتوفير موديلات AI محلية مجانية
- **XAMPP** — لتبسيط إعداد MySQL
- **Google Chrome** — لدعم Web Speech API بالعربي

---

استخدمت مكتبة GSAP مع ScrollTrigger للانيميشن 

استخدمت مكتبه ال  bcrypt للتشفير 
