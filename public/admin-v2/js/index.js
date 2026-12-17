// public/admin-v2/js/index.js
import { apiJson, requireAdmin, logoutAdmin, confirmDialog } from './admin-common.js';

requireAdmin();

const contentFrame = document.getElementById('content-frame');
const pageTitle = document.getElementById('page-title');
const menuItems = document.querySelectorAll('.menu-item');
const sidebar = document.getElementById('sidebar');
const sidebarOverlay = document.getElementById('sidebar-overlay');

function closeSidebar() {
    sidebar.classList.remove('open');
    sidebarOverlay.classList.remove('show');
}

menuItems.forEach(item => {
    item.addEventListener('click', (e) => {
        e.preventDefault();
        menuItems.forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        pageTitle.textContent = item.dataset.title;
        contentFrame.src = item.dataset.page;
        closeSidebar();
        localStorage.setItem('admin_current_page', item.dataset.page);
    });
});

const lastPage = localStorage.getItem('admin_current_page');
if (lastPage) {
    const menuItem = document.querySelector(`[data-page="${lastPage}"]`);
    if (menuItem) {
        menuItems.forEach(i => i.classList.remove('active'));
        menuItem.classList.add('active');
        pageTitle.textContent = menuItem.dataset.title;
        contentFrame.src = lastPage;
    }
}

document.getElementById('btn-toggle-sidebar').addEventListener('click', () => {
    sidebar.classList.toggle('open');
    sidebarOverlay.classList.toggle('show');
});
sidebarOverlay.addEventListener('click', closeSidebar);

document.getElementById('btn-logout').addEventListener('click', async () => {
    const ok = await confirmDialog('Выйти из админ-панели?', {
        title: 'Выход',
        confirmText: 'Выйти',
        danger: true,
    });
    if (ok) logoutAdmin();
});

async function loadReportsBadge() {
    const result = await apiJson('/admin/reports?limit=1');
    if (!result.ok || !result.data?.success) return;

    const badge = document.getElementById('reports-badge');
    const n = result.data.pendingCount || 0;

    if (n > 0) {
        badge.textContent = n;
        badge.style.display = 'inline-block';
    } else {
        badge.style.display = 'none';
    }
}
loadReportsBadge();
setInterval(loadReportsBadge, 30000);

window.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'UPDATE_BADGE') loadReportsBadge();
});