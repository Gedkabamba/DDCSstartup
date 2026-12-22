/* ============================================
    START-UP — JS commun
   Anti-vibe-codé : pas de spinner seul, pas d'anim partout
   ============================================ */

// ===== MENU BURGER =====
const burger = document.querySelector('.burger');
const navLinks = document.querySelector('.nav-links');
if (burger) {
    burger.addEventListener('click', () => {
        burger.classList.toggle('active');
        navLinks.classList.toggle('active');
    });
}

// ===== REVEAL AU SCROLL (IntersectionObserver) =====
const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
        if (entry.isIntersecting) {
            setTimeout(() => entry.target.classList.add('active'), i * 60);
            revealObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

// ===== FILTRES BLOG =====
const filterBtns = document.querySelectorAll('.filter-btn');
const articles = document.querySelectorAll('.article-card');
const noResults = document.getElementById('noResults');

if (filterBtns.length) {
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const filter = btn.dataset.filter;
            let visible = 0;

            articles.forEach(article => {
                const match = filter === 'all' || article.dataset.cat === filter;
                article.style.display = match ? '' : 'none';
                if (match) visible++;
            });

            if (noResults) {
                noResults.style.display = visible === 0 ? 'block' : 'none';
            }
        });
    });
}

// ===== FORMULAIRE CONTACT =====
const form = document.getElementById('contactForm');
if (form) {
    const submitBtn = document.getElementById('submitBtn');
    const success = document.getElementById('formSuccess');

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const originalText = submitBtn.textContent;
        submitBtn.textContent = 'Envoi en cours…';
        submitBtn.disabled = true;

        // Simulation d'envoi (à remplacer par un vrai backend plus tard)
        setTimeout(() => {
            success.classList.add('show');
            form.reset();
            submitBtn.textContent = originalText;
            submitBtn.disabled = false;
            setTimeout(() => success.classList.remove('show'), 6000);
        }, 1000);
    });
}

// ===== SMOOTH SCROLL (ancres internes) =====
document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', (e) => {
        const target = document.querySelector(a.getAttribute('href'));
        if (target) {
            e.preventDefault();
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });
});

/* ============================================
   MODE SOMBRE — persistance + respect prefers-color-scheme
   ============================================ */

(function initTheme() {
    const STORAGE_KEY = 'jd-theme';
    const root = document.documentElement;

    // 1. Priorité : choix sauvegardé > préférence système > clair
    const saved = localStorage.getItem(STORAGE_KEY);
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const theme = saved || (systemDark ? 'dark' : 'light');

    root.setAttribute('data-theme', theme);
    updateToggleIcon(theme);

    // 2. Écoute les changements système (si l'utilisateur n'a pas choisi)
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
        if (!localStorage.getItem(STORAGE_KEY)) {
            const newTheme = e.matches ? 'dark' : 'light';
            root.setAttribute('data-theme', newTheme);
            updateToggleIcon(newTheme);
        }
    });

    function updateToggleIcon(theme) {
        document.querySelectorAll('.theme-toggle').forEach(btn => {
            btn.textContent = theme === 'dark' ? '☀' : '☾';
            btn.setAttribute('aria-label',
                theme === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'
            );
        });
    }

    // 3. Délégation : fonctionne même si le bouton est ajouté plus tard
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('.theme-toggle');
        if (!btn) return;

        const current = root.getAttribute('data-theme');
        const next = current === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        localStorage.setItem(STORAGE_KEY, next);
        updateToggleIcon(next);
    });
})();

/* ============================================
   PWA — Service Worker + Install prompt
   ============================================ */

// ===== ENREGISTREMENT DU SERVICE WORKER =====
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then(reg => console.log('[PWA] SW enregistré :', reg.scope))
            .catch(err => console.warn('[PWA] SW échec :', err));
    });
}

// ===== INDICATEUR HORS-LIGNE =====
(function initOfflineIndicator() {
    const indicator = document.createElement('div');
    indicator.className = 'offline-indicator';
    indicator.textContent = 'Hors-ligne · contenu en cache';
    document.body.appendChild(indicator);

    function update() {
        indicator.classList.toggle('show', !navigator.onLine);
    }
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
})();

// ===== BANNIÈRE D'INSTALLATION PWA =====
(function initPWAInstall() {
    let deferredPrompt = null;
    const DISMISS_KEY = 'jd-pwa-dismissed';
    const DISMISS_DURATION = 1000 * 60 * 60 * 24 * 7; // 7 jours

    // Créer la bannière une seule fois
    function createBanner() {
        if (document.querySelector('.pwa-banner')) return;
        const banner = document.createElement('div');
        banner.className = 'pwa-banner';
        banner.innerHTML = `
            <div class="pwa-banner-text">
                <strong>Installer DDCS</strong>
                <span>Accès rapide, lecture hors-ligne du blog</span>
            </div>
            <div class="pwa-banner-actions">
                <button class="pwa-install-btn" type="button">Installer</button>
                <button class="pwa-dismiss-btn" type="button">Plus tard</button>
            </div>
        `;
        document.body.appendChild(banner);
        return banner;
    }

    function dismissedRecently() {
        const ts = localStorage.getItem(DISMISS_KEY);
        if (!ts) return false;
        return Date.now() - parseInt(ts, 10) < DISMISS_DURATION;
    }

    // Écoute l'événement natif
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;

        if (dismissedRecently()) return;

        const banner = createBanner();
        if (!banner) return;

        requestAnimationFrame(() => banner.classList.add('show'));

        banner.querySelector('.pwa-install-btn').addEventListener('click', async () => {
            if (!deferredPrompt) return;
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            console.log('[PWA] Choix utilisateur :', outcome);
            deferredPrompt = null;
            banner.classList.remove('show');
            setTimeout(() => banner.remove(), 400);
        });

        banner.querySelector('.pwa-dismiss-btn').addEventListener('click', () => {
            localStorage.setItem(DISMISS_KEY, Date.now().toString());
            banner.classList.remove('show');
            setTimeout(() => banner.remove(), 400);
        });
    });

    // L'app est déjà installée : on nettoie
    window.addEventListener('appinstalled', () => {
        console.log('[PWA] App installée');
        localStorage.removeItem(DISMISS_KEY);
        const banner = document.querySelector('.pwa-banner');
        if (banner) banner.remove();
    });
})();

/* ============================================
   TRANSITIONS DE PAGE (navigation fluide)
   ============================================ */

(function initPageTransitions() {
    // Respecte prefers-reduced-motion
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    // Cible uniquement les liens internes du même origine
    document.addEventListener('click', (e) => {
        const link = e.target.closest('a');
        if (!link) return;
        if (link.target === '_blank') return;
        if (link.hasAttribute('download')) return;
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;

        const href = link.getAttribute('href');
        if (!href) return;
        if (href.startsWith('#')) return;
        if (href.startsWith('mailto:') || href.startsWith('tel:')) return;
        if (href.startsWith('http') && !href.startsWith(window.location.origin)) return;

        // Même page sans hash → rien
        const url = new URL(href, window.location.href);
        if (url.pathname === window.location.pathname && url.hash === '') return;

        e.preventDefault();
        document.body.classList.add('page-exit');
        document.body.classList.add('is-loading');

        setTimeout(() => {
            window.location.href = href;
        }, 280);
    });

    // Si on revient via le bouton précédent, on nettoie
    window.addEventListener('pageshow', () => {
        document.body.classList.remove('page-exit');
        document.body.classList.remove('is-loading');
    });
})();

/* ============================================
   NOTIFICATIONS PUSH (blog)
   ============================================ */

(function initPushNotifications() {
    // Ne faire quelque chose que si le bloc existe (page blog)
    const block = document.querySelector('.notify-block');
    if (!block) return;

    const btn = block.querySelector('.notify-btn');
    if (!btn) return;

    // Vérifier le support
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
        btn.textContent = 'Non supporté sur ce navigateur';
        btn.disabled = true;
        return;
    }

    // État actuel
    function updateButton() {
        const perm = Notification.permission;
        if (perm === 'granted') {
            btn.textContent = 'Notifications activées';
            btn.classList.add('granted');
            btn.disabled = true;
        } else if (perm === 'denied') {
            btn.textContent = 'Bloqué dans le navigateur';
            btn.disabled = true;
        } else {
            btn.textContent = 'Activer les notifications';
            btn.disabled = false;
        }
    }
    updateButton();

    // Clic
    btn.addEventListener('click', async () => {
        try {
            const permission = await Notification.requestPermission();
            if (permission === 'granted') {
                showToast('Notifications activées', 'Vous recevrez un signal à chaque nouvel article.');
                updateButton();
                // Optionnel : afficher une notif de test
                // await showLocalNotification('Bienvenue', 'Les notifications sont prêtes.');
            } else if (permission === 'denied') {
                showToast('Notifications bloquées', 'Vous pouvez les réactiver dans les réglages du navigateur.');
                updateButton();
            } else {
                updateButton();
            }
        } catch (err) {
            console.warn('[Push] Erreur :', err);
            showToast('Erreur', 'Impossible de demander la permission.');
        }
    });
})();

// ===== Notification locale (utile pour tester sans backend) =====
async function showLocalNotification(title, body, url = './blog.html') {
    if (Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker.ready;
    reg.showNotification(title, {
        body,
        icon: './icons/icon-192.png',
        badge: './icons/icon-192.png',
        tag: 'jd-test',
        data: { url }
    });
}

/* ============================================
   TOAST (feedback léger)
   ============================================ */

function showToast(title, message) {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<strong>${title}</strong>${message}`;
    document.body.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('show'));

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 400);
    }, 4000);
}