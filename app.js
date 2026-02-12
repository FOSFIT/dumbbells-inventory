/* ===== FOSFIT 庫存管理（GAS 雲端版）===== */
(function () {
    'use strict';

    // ============================================================
    // ★★★ 請將下方網址替換為你部署的 GAS Web App 網址 ★★★
    // ============================================================
    const GAS_URL = 'https://script.google.com/macros/s/AKfycbzJO3FwO9obOmnRGaXmeGX2VNdJaYeyL-oMp6F4lBGCyPXrTaV9k-DmodoUqN60nVfd/exec';
    // ============================================================

    // --- State ---
    let data = {
        white: { stock: 0, history: [] },
        gray: { stock: 0, history: [] },
    };
    let isLoading = false;

    // --- DOM References ---
    const els = {
        whiteStock: document.getElementById('stock-white'),
        grayStock: document.getElementById('stock-gray'),
        whiteInput: document.getElementById('input-white'),
        grayInput: document.getElementById('input-gray'),
        whiteBtn: document.getElementById('btn-white'),
        grayBtn: document.getElementById('btn-gray'),
        whiteHistory: document.getElementById('history-white'),
        grayHistory: document.getElementById('history-gray'),
        resetBtn: document.getElementById('btn-reset'),
        toast: document.getElementById('toast'),
        loader: document.getElementById('loader'),
    };

    // --- Init ---
    bindEvents();
    fetchData();

    // ===== API Functions =====

    async function fetchData() {
        showLoader(true);
        try {
            const res = await fetch(GAS_URL);
            const json = await res.json();
            if (json.success) {
                data = json.data;
                render();
            } else {
                showToast('⚠️ 載入失敗：' + (json.error || '未知錯誤'));
            }
        } catch (err) {
            showToast('⚠️ 無法連線伺服器，請確認 GAS 網址是否正確');
            console.error('fetchData error:', err);
        } finally {
            showLoader(false);
        }
    }

    async function postData(payload) {
        try {
            const res = await fetch(GAS_URL, {
                method: 'POST',
                body: JSON.stringify(payload),
            });
            const json = await res.json();
            return json;
        } catch (err) {
            console.error('postData error:', err);
            return { success: false, error: '網路連線失敗' };
        }
    }

    // ===== Render =====

    function render() {
        renderStock('white');
        renderStock('gray');
        renderHistory('white');
        renderHistory('gray');
    }

    function renderStock(variant) {
        const el = variant === 'white' ? els.whiteStock : els.grayStock;
        const stock = data[variant].stock;
        el.textContent = stock;

        if (stock <= 3) {
            el.classList.add('low');
        } else {
            el.classList.remove('low');
        }
    }

    function renderHistory(variant) {
        const listEl = variant === 'white' ? els.whiteHistory : els.grayHistory;
        const history = data[variant].history;

        if (!history || history.length === 0) {
            listEl.innerHTML = '<li class="history__empty">尚無出貨紀錄</li>';
            return;
        }

        listEl.innerHTML = history
            .slice()
            .reverse()
            .map(
                (entry) =>
                    `<li class="history__item">
            <span class="history__date">${entry.date}</span>
            <span class="history__qty">-${entry.qty} 組</span>
          </li>`
            )
            .join('');
    }

    // ===== Handlers =====

    async function handleShip(variant) {
        if (isLoading) return;

        const inputEl = variant === 'white' ? els.whiteInput : els.grayInput;
        const qty = parseInt(inputEl.value, 10);

        if (isNaN(qty) || qty <= 0) {
            showToast('⚠️ 請輸入有效的出貨數量');
            inputEl.focus();
            return;
        }

        if (qty > data[variant].stock) {
            showToast('⚠️ 出貨數量不可超過目前庫存');
            inputEl.focus();
            return;
        }

        setLoading(true);
        const label = variant === 'white' ? '純潔白' : '內斂灰';

        const result = await postData({
            action: 'ship',
            variant: variant,
            qty: qty,
        });

        if (result.success) {
            data = result.data;
            render();
            animateStock(variant);
            inputEl.value = '';
            showToast(`✅ ${label} 已出貨 ${qty} 組，剩餘 ${data[variant].stock} 組`);
        } else {
            showToast('⚠️ 出貨失敗：' + (result.error || '未知錯誤'));
        }

        setLoading(false);
    }

    async function handleReset() {
        if (isLoading) return;
        if (!confirm('確定要重置所有庫存與出貨紀錄嗎？')) return;

        setLoading(true);
        const result = await postData({ action: 'reset' });

        if (result.success) {
            data = result.data;
            render();
            showToast('🔄 庫存已重置為初始值');
        } else {
            showToast('⚠️ 重置失敗：' + (result.error || '未知錯誤'));
        }

        setLoading(false);
    }

    // ===== UI Helpers =====

    function animateStock(variant) {
        const el = variant === 'white' ? els.whiteStock : els.grayStock;
        el.classList.remove('bounce');
        void el.offsetWidth;
        el.classList.add('bounce');
    }

    function setLoading(state) {
        isLoading = state;
        els.whiteBtn.disabled = state;
        els.grayBtn.disabled = state;
        els.resetBtn.disabled = state;

        if (state) {
            els.whiteBtn.textContent = '處理中…';
            els.grayBtn.textContent = '處理中…';
        } else {
            els.whiteBtn.textContent = '送出';
            els.grayBtn.textContent = '送出';
        }
    }

    function showLoader(visible) {
        if (els.loader) {
            els.loader.style.display = visible ? 'flex' : 'none';
        }
    }

    let toastTimer = null;
    function showToast(msg) {
        els.toast.textContent = msg;
        els.toast.classList.add('show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            els.toast.classList.remove('show');
        }, 2500);
    }

    // ===== Events =====

    function bindEvents() {
        els.whiteBtn.addEventListener('click', () => handleShip('white'));
        els.grayBtn.addEventListener('click', () => handleShip('gray'));
        els.resetBtn.addEventListener('click', handleReset);

        els.whiteInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') handleShip('white');
        });
        els.grayInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') handleShip('gray');
        });
    }
})();
