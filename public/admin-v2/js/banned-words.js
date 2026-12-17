// public/admin-v2/js/banned-words.js
import { apiJson, requireAdmin, escapeHtml, toast, confirmDialog } from './admin-common.js';

requireAdmin();

const wordsList = document.getElementById('words-list');
const newWordInput = document.getElementById('new-word');
const addBtn = document.getElementById('add-btn');

async function loadWords() {
    const result = await apiJson('/admin/banned-words');

    if (!result.ok) {
        wordsList.innerHTML = `<div class="error">Ошибка загрузки: ${escapeHtml(result.error)}</div>`;
        toast(result.error, 'error');
        return;
    }

    const data = result.data;
    if (!data.success) {
        wordsList.innerHTML = `<div class="error">Ошибка: ${escapeHtml(data.error || 'неизвестная')}</div>`;
        return;
    }

    const words = Array.isArray(data.words) ? data.words : [];
    if (words.length === 0) {
        wordsList.innerHTML = '<div class="empty">Список пуст</div>';
        return;
    }

    wordsList.innerHTML = words.map(w => `
        <div class="word-item">
            <span class="word-text">${escapeHtml(w.word)}</span>
            <button class="btn btn-delete" data-id="${escapeHtml(String(w.id))}">Удалить</button>
        </div>
    `).join('');
}

// Делегирование — один обработчик на весь список
wordsList.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-delete');
    if (btn) deleteWord(btn.dataset.id);
});

async function addWord() {
    const word = newWordInput.value.trim();
    if (!word) return;

    addBtn.disabled = true;
    const result = await apiJson('/admin/banned-words', {
        method: 'POST',
        body: JSON.stringify({ word }),
    });
    addBtn.disabled = false;

    if (result.ok) {
        newWordInput.value = '';
        loadWords();
        toast('Слово добавлено', 'success');
    } else {
        toast(result.error || 'Ошибка добавления', 'error');
    }
}

async function deleteWord(id) {
    const ok = await confirmDialog('Удалить это слово из списка?', {
        title: 'Удаление слова',
        confirmText: 'Удалить',
        danger: true,
    });
    if (!ok) return;

    const result = await apiJson(`/admin/banned-words/${encodeURIComponent(id)}`, {
        method: 'DELETE',
    });

    if (result.ok) {
        loadWords();
        toast('Слово удалено', 'success');
    } else {
        toast(result.error || 'Ошибка удаления', 'error');
    }
}

addBtn.addEventListener('click', addWord);
newWordInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addWord();
});

loadWords();