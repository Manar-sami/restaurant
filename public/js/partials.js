

async function loadLayout() {
    try {
      
        const headerRes = await fetch('./../partials/header.html');

        if (!headerRes.ok) {
            throw new Error('فشل تحميل الهيدر');
        }

        document.getElementById('header').innerHTML = await headerRes.text();

        
        const footerRes = await fetch('./../partials/footer.html');

        if (!footerRes.ok) {
            throw new Error('فشل تحميل الفوتر');
        }

        document.getElementById('footer').innerHTML = await footerRes.text();

        // Mobile Menu
        const menuToggle = document.getElementById('menuToggle');
        const closeMenu = document.getElementById('closeMenu');
        const navLinks = document.getElementById('navLinks');
        const menuOverlay = document.getElementById('menuOverlay');

        function toggleMenu() {
            navLinks.classList.toggle('active');
            menuOverlay.classList.toggle('active');
        }

        if (menuToggle && closeMenu && navLinks && menuOverlay) {
            menuToggle.addEventListener('click', toggleMenu);
            closeMenu.addEventListener('click', toggleMenu);
            menuOverlay.addEventListener('click', toggleMenu);
        }

        
        const navItems = document.querySelectorAll('.nav-item');
        const currentPath = window.location.pathname;

        navItems.forEach(item => {
            const itemHref = item.getAttribute('href');

            if (itemHref && currentPath.includes(itemHref) && itemHref !== '#') {
                navItems.forEach(nav => nav.classList.remove('active'));
                item.classList.add('active');
            }
        });

       await import('./support-chat.js');
        await loadUserArea();
        await refreshCartBadge();

    } catch (error) {
        console.error('خطأ في تحميل القالب:', error);
    }
}

function updateHeaderBadge(count) {
    const badge = document.querySelector('.cart-badge');
    if (!badge) return;

    badge.textContent = count;
    badge.style.display = count > 0 ? 'flex' : 'none';
}

async function refreshCartBadge() {
    try {
        const response = await fetch('/api/cart', {
            credentials: 'same-origin'
        });

        // 401 (غير مسجّل دخول) أو أي خطأ
        if (!response.ok) {
            updateHeaderBadge(0);
            return;
        }

        const data = await response.json();
        updateHeaderBadge(Number(data.count) || 0);
    } catch (error) {
        console.error('Cart badge error:', error);
    }
}

// متاحة لباقي ملفات الصفحات (مثل القائمة بعد إضافة منتج)
window.updateHeaderBadge = updateHeaderBadge;
window.refreshCartBadge = refreshCartBadge;



async function loadUserArea() {
    const userArea = document.getElementById('userArea');

    if (!userArea) return;

    try {
        const response = await fetch('/api/auth/me', {
            credentials: 'same-origin'
        });

        const data = await response.json();

        if (!data.loggedIn) return;

        const user = data.user;

        userArea.innerHTML = `
            <div class="account-wrapper">
                <button class="account-button" id="accountButton" type="button">
                    <span class="account-avatar">
                        <i class="fa-solid fa-user"></i>
                    </span>

                    <span class="account-name"></span>

                    <i class="fa-solid fa-chevron-down account-arrow"></i>
                </button>

                <div class="account-dropdown" id="accountDropdown">
                    <div class="account-info">
                        <span class="dropdown-avatar">
                            <i class="fa-solid fa-user"></i>
                        </span>

                        <div class="account-details">
                            <strong class="dropdown-name"></strong>
                            <span class="dropdown-email"></span>
                        </div>
                    </div>

                    <div class="dropdown-divider"></div>

                    <button class="logout-button" id="logoutButton" type="button">
                        <i class="fa-solid fa-right-from-bracket"></i>
                        <span>تسجيل الخروج</span>
                    </button>
                </div>
            </div>
        `;

    
        userArea.querySelector('.account-name').textContent = user.name;
        userArea.querySelector('.dropdown-name').textContent = user.name;

        const emailElement = userArea.querySelector('.dropdown-email');

        if (user.email) {
            emailElement.textContent = user.email;
        } else {
            emailElement.remove();
        }

        const accountButton = document.getElementById('accountButton');
        const accountDropdown = document.getElementById('accountDropdown');
        const logoutButton = document.getElementById('logoutButton');

        
        accountButton.addEventListener('click', () => {
            accountDropdown.classList.toggle('show');
            accountButton.classList.toggle('active');
        });

      
        document.addEventListener('click', (event) => {
            if (!userArea.contains(event.target)) {
                accountDropdown.classList.remove('show');
                accountButton.classList.remove('active');
            }
        });

        // Logout
        logoutButton.addEventListener('click', async () => {
            logoutButton.disabled = true;

            try {
                const logoutResponse = await fetch('/api/auth/logout', {
                    method: 'POST',
                    credentials: 'same-origin'
                });

                const logoutData = await logoutResponse.json();

                if (!logoutResponse.ok) {
                    throw new Error(logoutData.error || 'فشل تسجيل الخروج');
                }

                window.location.href = '/login';

            } catch (error) {
                console.error('Logout error:', error);

                Swal.fire({
                    icon: 'error',
                    title: 'تعذر تسجيل الخروج',
                    text: error.message,
                    confirmButtonText: 'حسنًا',
                    confirmButtonColor: '#b8860b'
                });

                logoutButton.disabled = false;
            }
        });

    } catch (error) {
        console.error('Error loading user:', error);
    }
}

loadLayout();


window.addEventListener('pageshow', (event) => {
    if (event.persisted) refreshCartBadge();
});