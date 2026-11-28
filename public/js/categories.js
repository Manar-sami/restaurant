
// ============================================================
// Categories Module (categories.js)
// ============================================================

let allCategories = [];

// تحميل التصنيفات من الخادم
async function loadCategories() {
  const container = document.getElementById('categoriesContainer');
  if (!container) return;

  try {
    container.innerHTML = `
      <p style="text-align:center;color:#b8860b;padding:20px;">
        جاري تحميل التصنيفات...
      </p>
    `;

    const response = await fetch('/api/categories/public');

    if (!response.ok) {
      throw new Error('فشل جلب التصنيفات');
    }

    const data = await response.json();

    if (!Array.isArray(data)) {
      throw new Error('بيانات التصنيفات غير صحيحة');
    }

    allCategories = data;
    renderCategories();

  } catch (e) {
    console.error('Error loading categories:', e);

    container.innerHTML = `
      <p style="text-align:center;color:red;padding:20px;">
        تعذّر تحميل التصنيفات حالياً.
      </p>
    `;
  }
}

// عرض التصنيفات
function renderCategories() {
  const container = document.getElementById('categoriesContainer');
  if (!container) return;

  if (!Array.isArray(allCategories) || allCategories.length === 0) {
    container.innerHTML = `
      <p style="text-align:center;color:#b8860b;padding:20px;">
        لا توجد تصنيفات متاحة حالياً.
      </p>
    `;
    return;
  }

  const html = `
    <div style="max-width:1200px;margin:30px auto;text-align:center;padding:50px 0px;" dir="rtl">

      <span style="color:#bfa071;font-size:13px;letter-spacing:2px;display:block;margin-bottom:5px;">
        مناخ التذوق الراقي
      </span>

      <h2 style="font-size:32px;font-weight:700;margin:0 0 40px;color:#fff;">
        تصنيفات الطهي الفاخر
      </h2>

      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:20px;">

        ${allCategories.map(cat => {
          const icon = cat.icon || 'fa-solid fa-utensils';
          const description = cat.description || 'خيار فاخر';

          return `
            <div
              class="category-card"
              data-category-name="${cat.name}"
              style="background:#141414;border:1px solid #222;border-radius:12px;padding:30px 15px;text-align:center;cursor:pointer;transition:all 0.3s;"
            >

              <div style="font-size:32px;color:#bfa071;margin-bottom:15px;">
                <i class="${icon}"></i>
              </div>

              <h3 style="font-size:16px;font-weight:600;color:#fff;margin:0 0 8px;">
                ${cat.name}
              </h3>

              <p style="font-size:12px;color:#777;margin:0;">
                ${description}
              </p>

            </div>
          `;
        }).join('')}

      </div>
    </div>
  `;

  container.innerHTML = html;


  container.querySelectorAll('.category-card').forEach(card => {
    card.addEventListener('mouseenter', () => {
      card.style.borderColor = '#b8860b';
      card.style.transform = 'translateY(-5px)';
    });

    card.addEventListener('mouseleave', () => {
      card.style.borderColor = '#222';
      card.style.transform = 'translateY(0)';
    });

    
    card.addEventListener('click', () => {
      const menuSection = document.getElementById('menuSection');

      if (menuSection) {
        menuSection.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        });
      }
    });
  });
}


document.addEventListener('DOMContentLoaded', () => {
  loadCategories();
});
