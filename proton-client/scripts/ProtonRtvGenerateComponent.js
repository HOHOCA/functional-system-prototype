/**
 * 质子-RTV 生成弹窗
 * 多选射束后生成 PTV 类型衍生 ROI。射束有没有等中心都可以勾选。
 * 默认勾选未生成、需要更新的射束；最新、手动覆盖默认不勾选。
 */
class ProtonRtvGenerateComponent {
    constructor(options = {}) {
        this.options = {
            mountContainer: document.body,
            beams: [],
            onConfirm: null,
            onCancel: null,
            ...options
        };
        this.modalEl = null;
        this.selectedIds = new Set();
        this.ensureStyles();
    }

    ensureStyles() {
        if (document.getElementById('proton-rtv-generate-styles')) return;
        const style = document.createElement('style');
        style.id = 'proton-rtv-generate-styles';
        style.textContent = `
            .prtv-mask{
                position: fixed;
                inset: 0;
                z-index: 10070;
                background: rgba(0,0,0,0.68);
                display: flex;
                align-items: center;
                justify-content: center;
                font-family: 'Microsoft YaHei', 'PingFang SC', -apple-system, sans-serif;
                color: #ddd;
                font-size: 13px;
            }
            .prtv-mask.embedded{
                position: absolute;
            }
            .prtv-dialog{
                width: min(500px, calc(100vw - 48px));
                background: #1f1f1f;
                border: 1px solid #3f3f3f;
                border-radius: 6px;
                box-shadow: 0 12px 28px rgba(0,0,0,0.45);
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }
            .prtv-header{
                height: 44px;
                border-bottom: 1px solid #383838;
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 0 12px 0 14px;
                background: #262626;
            }
            .prtv-header h3{
                margin: 0;
                font-size: 16px;
                color: #f0f0f0;
                font-weight: 500;
            }
            .prtv-close{
                border: none;
                background: transparent;
                color: #a8a8a8;
                width: 28px;
                height: 28px;
                border-radius: 4px;
                cursor: pointer;
            }
            .prtv-close:hover{
                background: rgba(255,255,255,0.08);
                color: #fff;
            }
            .prtv-body{
                padding: 14px 14px 8px;
                background: #232323;
            }
            .prtv-toolbar{
                display: flex;
                align-items: center;
                justify-content: space-between;
                margin-bottom: 8px;
                color: #c8c8c8;
            }
            .prtv-select-all{
                border: none;
                background: transparent;
                color: #249BD9;
                cursor: pointer;
                font-size: 13px;
                font-family: inherit;
                padding: 0;
            }
            .prtv-select-all:hover{ color: #33addf; }
            .prtv-list{
                border: 1px solid #3d3d3d;
                background: #1a1a1a;
                max-height: 240px;
                overflow: auto;
            }
            .prtv-row{
                display: grid;
                grid-template-columns: 28px 1fr 72px 92px;
                align-items: center;
                min-height: 34px;
                padding: 0 8px;
                border-bottom: 1px solid #2e2e2e;
            }
            .prtv-row:last-child{ border-bottom: none; }
            .prtv-row input{ accent-color: #249BD9; }
            .prtv-status{ font-size: 12px; color: #9a9a9a; text-align: right; }
            .prtv-status.is-latest{ color: #8fbf8f; }
            .prtv-status.is-need{ color: #e0c07a; }
            .prtv-status.is-manual{ color: #d7a0a0; }
            .prtv-warn{
                visibility: hidden;
                margin-top: 10px;
                min-height: 54px;
                box-sizing: border-box;
                padding: 8px 10px;
                background: #3a2e16;
                border: 1px solid #8a6a2a;
                color: #f0d48a;
                font-size: 12px;
                line-height: 1.5;
            }
            .prtv-warn.show{ visibility: visible; }
            .prtv-hint{
                margin-top: 8px;
                color: #8f8f8f;
                font-size: 12px;
            }
            .prtv-footer{
                border-top: 1px solid #383838;
                height: 56px;
                display: flex;
                align-items: center;
                justify-content: flex-end;
                gap: 10px;
                padding: 0 14px;
                background: #262626;
            }
            .prtv-btn{
                min-width: 92px;
                height: 34px;
                border-radius: 4px;
                border: 1px solid #8a8a8a;
                background: transparent;
                color: #eaeaea;
                cursor: pointer;
                font-family: inherit;
            }
            .prtv-btn:hover{ background: rgba(255,255,255,0.06); }
            .prtv-btn.primary{
                border-color: #249BD9;
                background: #249BD9;
                color: #fff;
            }
            .prtv-btn.primary:hover{ background: #33addf; }
            .prtv-btn:disabled{
                opacity: 0.45;
                cursor: not-allowed;
            }
        `;
        document.head.appendChild(style);
    }

    beamHasIso(beam) {
        const iso = String(beam?.iso || beam?.isocenter || '').trim();
        return Boolean(iso) && iso !== '—' && iso !== '-';
    }

    rtvNameFor(beam, index) {
        const matched = String(beam?.name || '').match(/(\d+)\s*$/);
        const n = matched ? matched[1] : String(index + 1);
        return `RTV${n}`;
    }

    normalizeBeams() {
        return (this.options.beams || []).map((beam, index) => ({
            id: String(beam.id ?? beam.name ?? index),
            name: beam.name || `Beam ${index + 1}`,
            iso: this.beamHasIso(beam) ? String(beam.iso || beam.isocenter).trim() : '',
            rtvName: beam.rtvName || beam.existingRtv || '',
            rtvStatus: beam.rtvStatus || ''
        }));
    }

    statusLabel(beam) {
        if (!beam.rtvName) return '未生成';
        if (beam.rtvStatus === 'need-update') return '需要更新';
        if (beam.rtvStatus === 'manual') return '手动覆盖';
        return '最新';
    }

    statusClass(beam) {
        if (beam.rtvStatus === 'need-update') return 'prtv-status is-need';
        if (beam.rtvStatus === 'manual') return 'prtv-status is-manual';
        if (beam.rtvName) return 'prtv-status is-latest';
        return 'prtv-status';
    }

    defaultSelected(beam) {
        return !beam.rtvName || beam.rtvStatus === 'need-update';
    }

    allBeamsSelected() {
        const beams = this.beams || [];
        return beams.length > 0 && beams.every((beam) => this.selectedIds.has(beam.id));
    }

    updateText(beams) {
        const hit = beams.filter((beam) => this.selectedIds.has(beam.id) && beam.rtvName);
        if (!hit.length) return '';
        const parts = hit.map((beam) => `${beam.name}（${this.statusLabel(beam)}）`);
        if (hit.length === 1) {
            return `${parts[0]} 生成后会按当前靶区更新 ${hit[0].rtvName} 的轮廓。`;
        }
        if (hit.length <= 3) {
            return `${parts.join('、')} 生成后会按当前靶区更新这些 RTV 的轮廓。`;
        }
        return `${parts.slice(0, 3).join('、')} 等 ${hit.length} 条射束生成后会按当前靶区更新这些 RTV 的轮廓。`;
    }

    show() {
        if (this.modalEl) return;
        const beams = this.normalizeBeams();
        this.beams = beams;
        this.selectedIds = new Set(beams.filter((beam) => this.defaultSelected(beam)).map((beam) => beam.id));

        this.modalEl = document.createElement('div');
        this.modalEl.className = 'prtv-mask';
        const mountContainer = this.options.mountContainer || document.body;
        if (mountContainer !== document.body) {
            this.modalEl.classList.add('embedded');
            if (getComputedStyle(mountContainer).position === 'static') {
                mountContainer.style.position = 'relative';
            }
        }

        this.modalEl.innerHTML = `
            <div class="prtv-dialog" role="dialog" aria-modal="true" aria-label="RTV 生成">
                <div class="prtv-header">
                    <h3>RTV 生成</h3>
                    <button type="button" class="prtv-close" data-role="close" aria-label="关闭">×</button>
                </div>
                <div class="prtv-body">
                    <div class="prtv-toolbar">
                        <span>选择射束</span>
                        <button type="button" class="prtv-select-all" data-role="select-all">全选</button>
                    </div>
                    <div class="prtv-list" data-role="list"></div>
                    <div class="prtv-warn" data-role="warn"></div>
                    <div class="prtv-hint">生成结果为 PTV 类型衍生 ROI，名称与射束对应。默认勾选未生成和需要更新的射束。</div>
                </div>
                <div class="prtv-footer">
                    <button type="button" class="prtv-btn" data-role="cancel">取消</button>
                    <button type="button" class="prtv-btn primary" data-role="confirm">生成</button>
                </div>
            </div>
        `;
        mountContainer.appendChild(this.modalEl);
        this.renderList();
        this.bind();
    }

    renderList() {
        const list = this.modalEl?.querySelector('[data-role="list"]');
        if (!list) return;
        list.innerHTML = this.beams.map((beam) => {
            const checked = this.selectedIds.has(beam.id);
            const status = this.statusLabel(beam);
            const statusClass = this.statusClass(beam);
            return `
                <label class="prtv-row">
                    <input type="checkbox" data-beam-id="${beam.id}" ${checked ? 'checked' : ''}>
                    <span>${this.escape(beam.name)}</span>
                    <span>${this.escape(beam.iso || '—')}</span>
                    <span class="${statusClass}">${this.escape(status)}</span>
                </label>
            `;
        }).join('');
        this.refreshState();
    }

    refreshState() {
        const warn = this.modalEl?.querySelector('[data-role="warn"]');
        const confirmBtn = this.modalEl?.querySelector('[data-role="confirm"]');
        const selectAllBtn = this.modalEl?.querySelector('[data-role="select-all"]');
        const text = this.updateText(this.beams);
        if (warn) {
            warn.textContent = text;
            warn.classList.toggle('show', Boolean(text));
        }
        if (confirmBtn) confirmBtn.disabled = this.selectedIds.size === 0;
        if (selectAllBtn) {
            selectAllBtn.textContent = this.allBeamsSelected() ? '取消全选' : '全选';
        }
    }

    bind() {
        const root = this.modalEl;
        if (!root) return;
        root.querySelector('[data-role="close"]')?.addEventListener('click', () => this.cancel());
        root.querySelector('[data-role="cancel"]')?.addEventListener('click', () => this.cancel());
        root.querySelector('[data-role="select-all"]')?.addEventListener('click', () => {
            if (this.allBeamsSelected()) {
                (this.beams || []).forEach((beam) => this.selectedIds.delete(beam.id));
            } else {
                (this.beams || []).forEach((beam) => this.selectedIds.add(beam.id));
            }
            this.renderList();
        });
        root.querySelector('[data-role="list"]')?.addEventListener('change', (event) => {
            const input = event.target;
            if (!(input instanceof HTMLInputElement) || !input.dataset.beamId) return;
            if (input.checked) this.selectedIds.add(input.dataset.beamId);
            else this.selectedIds.delete(input.dataset.beamId);
            this.refreshState();
        });
        root.querySelector('[data-role="confirm"]')?.addEventListener('click', () => {
            if (!this.selectedIds.size) return;
            const selected = this.beams.filter((beam) => this.selectedIds.has(beam.id));
            this.hide();
            if (typeof this.options.onConfirm === 'function') {
                this.options.onConfirm(selected);
            }
        });
    }

    cancel() {
        this.hide();
        if (typeof this.options.onCancel === 'function') this.options.onCancel();
    }

    hide() {
        if (!this.modalEl) return;
        this.modalEl.remove();
        this.modalEl = null;
    }

    escape(value) {
        return String(value ?? '')
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;');
    }
}

if (typeof window !== 'undefined') {
    window.ProtonRtvGenerateComponent = ProtonRtvGenerateComponent;
}
