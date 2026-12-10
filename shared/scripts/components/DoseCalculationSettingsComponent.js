// 剂量计算设置（公共弹窗）。质子可带上当前扫描机的 SPR 曲线，默认为空、非必选。
// 剂量计算算法为 Monte Carlo 时 SPR 置灰并显示空，其他算法才可选择。
class DoseCalculationSettingsComponent {
    constructor(options = {}) {
        this.options = {
            mountContainer: document.body,
            showSpr: true,
            scannerId: 'ge',
            curves: [
                { id: 'se', name: '单能' },
                { id: 'de', name: '双能' }
            ],
            onConfirm: null,
            onCancel: null,
            ...options
        };
        this.settings = {
            algorithm: 'Monte Carlo',
            doseType: 'Dose-to-water',
            sprCurveId: '',
            uncertaintyMode: 'particles',
            uncertaintyPercent: '2.00',
            particleMantissa: '1.0',
            particleExponent: '8',
            doseGrid: '自定义',
            gridRl: '0.30',
            gridIs: '0.30',
            gridPa: '0.30',
            uniformGrid: true
        };
        this.modalEl = null;
        this._onEsc = this.handleEsc.bind(this);
        this.ensureStyles();
    }

    ensureStyles() {
        if (document.getElementById('dose-calculation-settings-styles')) return;
        const style = document.createElement('style');
        style.id = 'dose-calculation-settings-styles';
        style.textContent = `
            .dcs-mask {
                position: fixed;
                inset: 0;
                z-index: 10060;
                background: rgba(0, 0, 0, 0.55);
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .dcs-mask.embedded { position: absolute; }
            .dcs-dialog {
                width: min(760px, calc(100vw - 32px));
                max-height: calc(100vh - 32px);
                background: #1c1c1c;
                border: 1px solid #3a3a3a;
                border-radius: 6px;
                box-shadow: 0 16px 40px rgba(0, 0, 0, 0.45);
                display: flex;
                flex-direction: column;
                overflow: hidden;
                color: #e8e8e8;
                font-size: 13px;
                font-family: "Microsoft YaHei", sans-serif;
            }
            .dcs-header {
                height: 44px;
                padding: 0 8px 0 16px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                border-bottom: 1px solid #333;
            }
            .dcs-header h3 {
                margin: 0;
                font-size: 15px;
                font-weight: 600;
                color: #f3f3f3;
            }
            .dcs-close {
                width: 32px;
                height: 32px;
                border: none;
                background: transparent;
                color: #c8c8c8;
                font-size: 20px;
                line-height: 1;
                border-radius: 4px;
                cursor: pointer;
            }
            .dcs-close:hover { background: rgba(255, 255, 255, 0.08); color: #fff; }
            .dcs-body { flex: 1; min-height: 0; padding: 16px 22px 8px; overflow: auto; }
            .dcs-row {
                display: flex;
                align-items: flex-start;
                margin-bottom: 12px;
            }
            .dcs-label {
                width: 112px;
                flex-shrink: 0;
                text-align: right;
                padding-top: 7px;
                margin-right: 12px;
                color: #f0f0f0;
            }
            .dcs-row.is-disabled .dcs-label { color: #777; }
            .dcs-field { flex: 1; min-width: 0; }
            .dcs-select, .dcs-input {
                height: 30px;
                border: 1px solid #3a3a3a;
                background: #101010;
                color: #f0f0f0;
                border-radius: 3px;
                padding: 0 8px;
                outline: none;
                font: inherit;
            }
            .dcs-select {
                width: 100%;
                appearance: none;
                background-image: linear-gradient(45deg, transparent 50%, #bdbdbd 50%), linear-gradient(135deg, #bdbdbd 50%, transparent 50%);
                background-position: calc(100% - 14px) 12px, calc(100% - 8px) 12px;
                background-size: 6px 6px, 6px 6px;
                background-repeat: no-repeat;
                background-color: #101010;
                padding-right: 26px;
            }
            .dcs-select:focus, .dcs-input:focus { border-color: #249BD9; }
            .dcs-select:disabled, .dcs-input:disabled { color: #777; background-color: #161616; }
            .dcs-radio-line {
                display: flex;
                align-items: center;
                gap: 8px;
                min-height: 30px;
                margin-bottom: 8px;
                white-space: nowrap;
            }
            .dcs-radio-line:last-child { margin-bottom: 0; }
            .dcs-radio-line input[type="radio"] { accent-color: #2f89f0; margin: 0; }
            .dcs-input.percent { width: 72px; text-align: center; }
            .dcs-sci {
                display: inline-flex;
                align-items: center;
                border: 1px solid #3a3a3a;
                border-radius: 3px;
                overflow: hidden;
                background: #101010;
            }
            .dcs-sci input {
                width: 52px;
                height: 28px;
                border: none;
                background: transparent;
                color: #f0f0f0;
                text-align: center;
                font: inherit;
                outline: none;
            }
            .dcs-sci input:disabled { color: #777; }
            .dcs-sci .e {
                color: #d0d0d0;
                padding: 0 4px;
            }
            .dcs-unit { color: #d0d0d0; }
            .dcs-grid-head, .dcs-grid-inputs {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 16px;
            }
            .dcs-grid-head { color: #d8d8d8; margin-bottom: 4px; }
            .dcs-grid-head span, .dcs-axis { text-align: center; }
            .dcs-axis { display: flex; align-items: center; justify-content: center; gap: 6px; }
            .dcs-axis .dcs-input { width: 64px; text-align: center; }
            .dcs-check {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                margin-top: 8px;
                color: #f0f0f0;
            }
            .dcs-check input { accent-color: #2f89f0; margin: 0; }
            .dcs-figure {
                display: flex;
                justify-content: center;
                margin: 6px 0 4px;
            }
            .dcs-figure svg { width: 220px; height: 230px; display: block; }
            .dcs-dialog input[type="number"]::-webkit-outer-spin-button,
            .dcs-dialog input[type="number"]::-webkit-inner-spin-button {
                -webkit-appearance: none;
                margin: 0;
            }
            .dcs-footer {
                display: flex;
                justify-content: flex-end;
                gap: 10px;
                padding: 12px 16px;
                border-top: 1px solid #333;
            }
            .dcs-btn {
                height: 32px;
                min-width: 76px;
                padding: 0 16px;
                border: none;
                border-radius: 4px;
                font: inherit;
                cursor: pointer;
            }
            .dcs-btn.cancel { background: #4a4a4a; color: #f0f0f0; }
            .dcs-btn.cancel:hover { background: #5a5a5a; }
            .dcs-btn.ok { background: #249BD9; color: #fff; }
            .dcs-btn.ok:hover { background: #1e8ac4; }
        `;
        document.head.appendChild(style);
    }

    esc(text) {
        return String(text == null ? '' : text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/"/g, '&quot;');
    }

    scannerCurves() {
        const scannerId = this.options.scannerId || 'ge';
        try {
            const raw = localStorage.getItem('manteia-proton-ct-spr');
            if (raw) {
                const list = JSON.parse(raw);
                const machine = Array.isArray(list) ? list.find((m) => m.id === scannerId) : null;
                if (machine) return machine.curves || [];
            }
        } catch (err) { /* 没有目录时用调用方给的曲线 */ }
        return this.options.curves || [];
    }

    figureSvg() {
        return `
            <svg viewBox="0 0 240 250" aria-hidden="true">
                <text x="120" y="16" text-anchor="middle" fill="#d0d0d0" font-size="13">上</text>
                <text x="28" y="118" text-anchor="middle" fill="#d0d0d0" font-size="13">右</text>
                <text x="214" y="108" text-anchor="middle" fill="#d0d0d0" font-size="13">后</text>
                <text x="46" y="196" text-anchor="middle" fill="#d0d0d0" font-size="13">前</text>
                <text x="196" y="196" text-anchor="middle" fill="#d0d0d0" font-size="13">左</text>
                <text x="120" y="244" text-anchor="middle" fill="#d0d0d0" font-size="13">下</text>
                <g fill="#d7b89a">
                    <circle cx="120" cy="42" r="14"/>
                    <rect x="114" y="54" width="12" height="10" rx="3"/>
                    <path d="M92 78c8-10 48-10 56 0l8 18c2 6-2 10-8 10h-8l6 28h-52l6-28h-8c-6 0-10-4-8-10z"/>
                    <path d="M96 104c-16 8-28 28-24 42 2 6 8 6 10 2 6-14 12-24 22-28"/>
                    <path d="M144 104c16 8 28 28 24 42-2 6-8 6-10 2-6-14-12-24-22-28"/>
                    <path d="M104 132h14l-2 62h-16z"/>
                    <path d="M122 132h14l4 62h-16z"/>
                </g>
                <path d="M100 108h40v16c0 4-4 8-8 8h-24c-4 0-8-4-8-8z" fill="#2f7de1"/>
                <ellipse cx="102" cy="198" rx="9" ry="5" fill="#3cb56a"/>
                <ellipse cx="140" cy="198" rx="9" ry="5" fill="#e07a2f"/>
            </svg>
        `;
    }

    render() {
        const sprRow = this.options.showSpr === false ? '' : `
            <div class="dcs-row" id="dcsSprRow">
                <div class="dcs-label">SPR曲线</div>
                <div class="dcs-field"><select class="dcs-select" id="dcsSpr"></select></div>
            </div>
        `;
        this.modalEl = document.createElement('div');
        this.modalEl.className = 'dcs-mask';
        this.modalEl.innerHTML = `
            <div class="dcs-dialog" role="dialog" aria-modal="true" aria-labelledby="dcsTitle">
                <div class="dcs-header">
                    <h3 id="dcsTitle">剂量计算设置</h3>
                    <button type="button" class="dcs-close" data-act="close" aria-label="关闭">&times;</button>
                </div>
                <div class="dcs-body">
                    <div class="dcs-row">
                        <div class="dcs-label">剂量计算算法</div>
                        <div class="dcs-field">
                            <select class="dcs-select" id="dcsAlgorithm">
                                <option>Monte Carlo</option>
                                <option>PB</option>
                            </select>
                        </div>
                    </div>
                    <div class="dcs-row">
                        <div class="dcs-label">剂量类型</div>
                        <div class="dcs-field">
                            <select class="dcs-select" id="dcsDoseType">
                                <option>Dose-to-water</option>
                                <option>Dose-to-medium</option>
                            </select>
                        </div>
                    </div>
                    ${sprRow}
                    <div class="dcs-row">
                        <div class="dcs-label">剂量计算不确定性</div>
                        <div class="dcs-field">
                            <label class="dcs-radio-line">
                                <input type="radio" name="dcsUncertainty" value="percent">
                                <span>不确定度设置</span>
                                <input class="dcs-input percent" id="dcsPercent" autocomplete="off">
                                <span class="dcs-unit">%</span>
                            </label>
                            <label class="dcs-radio-line">
                                <input type="radio" name="dcsUncertainty" value="particles">
                                <span>剂量计算粒子数</span>
                                <span class="dcs-sci">
                                    <input id="dcsMantissa" autocomplete="off">
                                    <span class="e">e</span>
                                    <input id="dcsExponent" autocomplete="off">
                                </span>
                            </label>
                        </div>
                    </div>
                    <div class="dcs-row">
                        <div class="dcs-label">剂量网格</div>
                        <div class="dcs-field">
                            <select class="dcs-select" id="dcsGrid">
                                <option>自定义</option>
                                <option>与计划图像一致</option>
                            </select>
                        </div>
                    </div>
                    <div class="dcs-row">
                        <div class="dcs-label">网格大小</div>
                        <div class="dcs-field">
                            <div class="dcs-grid-head"><span>左-右</span><span>上-下</span><span>前-后</span></div>
                            <div class="dcs-grid-inputs">
                                <label class="dcs-axis"><input class="dcs-input" id="dcsRl" autocomplete="off"><span class="dcs-unit">cm</span></label>
                                <label class="dcs-axis"><input class="dcs-input" id="dcsIs" autocomplete="off"><span class="dcs-unit">cm</span></label>
                                <label class="dcs-axis"><input class="dcs-input" id="dcsPa" autocomplete="off"><span class="dcs-unit">cm</span></label>
                            </div>
                            <label class="dcs-check"><input type="checkbox" id="dcsUniform">统一网格大小</label>
                        </div>
                    </div>
                    <div class="dcs-figure">${this.figureSvg()}</div>
                </div>
                <div class="dcs-footer">
                    <button type="button" class="dcs-btn cancel" data-act="cancel">取消</button>
                    <button type="button" class="dcs-btn ok" data-act="ok">确定</button>
                </div>
            </div>
        `;
        this.modalEl.addEventListener('click', (e) => {
            if (e.target === this.modalEl && this.options.mountContainer === document.body) this.cancel();
            const act = e.target.closest('[data-act]');
            if (!act) return;
            if (act.dataset.act === 'ok') this.confirm();
            else this.cancel();
        });
        this.modalEl.querySelectorAll('input[name="dcsUncertainty"]').forEach((input) => {
            input.addEventListener('change', () => this.syncUncertainty());
        });
        this.modalEl.querySelector('#dcsAlgorithm').addEventListener('change', () => this.syncSpr());
        const spr = this.modalEl.querySelector('#dcsSpr');
        if (spr) {
            spr.addEventListener('change', () => {
                if (!spr.disabled) this._sprDraft = spr.value;
            });
        }
        this.modalEl.querySelector('#dcsGrid').addEventListener('change', () => this.syncGrid());
        this.modalEl.querySelector('#dcsUniform').addEventListener('change', () => this.syncGrid());
        ['#dcsRl', '#dcsIs', '#dcsPa'].forEach((id) => {
            this.modalEl.querySelector(id).addEventListener('input', (e) => this.onGridInput(e.target));
        });
    }

    fill() {
        const s = this.settings;
        const q = (id) => this.modalEl.querySelector(id);
        q('#dcsAlgorithm').value = s.algorithm;
        q('#dcsDoseType').value = s.doseType;
        if (this.options.showSpr !== false) {
            const curves = this.scannerCurves();
            const known = curves.some((c) => c.id === s.sprCurveId);
            if (!known) s.sprCurveId = '';
            q('#dcsSpr').innerHTML = '<option value=""></option>' + curves.map((c) => {
                return '<option value="' + this.esc(c.id) + '">' + this.esc(c.name) + '</option>';
            }).join('');
            this._sprDraft = s.sprCurveId || '';
            q('#dcsSpr').value = this._sprDraft;
        }
        this.syncSpr();
        this.modalEl.querySelectorAll('input[name="dcsUncertainty"]').forEach((input) => {
            input.checked = input.value === s.uncertaintyMode;
        });
        q('#dcsPercent').value = s.uncertaintyPercent;
        q('#dcsMantissa').value = s.particleMantissa;
        q('#dcsExponent').value = s.particleExponent;
        q('#dcsGrid').value = s.doseGrid;
        q('#dcsRl').value = s.gridRl;
        q('#dcsIs').value = s.gridIs;
        q('#dcsPa').value = s.gridPa;
        q('#dcsUniform').checked = !!s.uniformGrid;
        this.syncUncertainty();
        this.syncGrid();
    }

    syncSpr() {
        const spr = this.modalEl.querySelector('#dcsSpr');
        if (!spr) return;
        const monteCarlo = this.modalEl.querySelector('#dcsAlgorithm').value === 'Monte Carlo';
        const row = spr.closest('.dcs-row');
        if (monteCarlo) {
            if (spr.value) this._sprDraft = spr.value;
            spr.value = '';
            spr.disabled = true;
            if (row) row.classList.add('is-disabled');
            return;
        }
        spr.disabled = false;
        if (row) row.classList.remove('is-disabled');
        const draft = this._sprDraft || '';
        spr.value = [...spr.options].some((option) => option.value === draft) ? draft : '';
    }

    syncUncertainty() {
        const mode = this.modalEl.querySelector('input[name="dcsUncertainty"]:checked').value;
        const particlesOn = mode === 'particles';
        this.modalEl.querySelector('#dcsPercent').disabled = particlesOn;
        this.modalEl.querySelector('#dcsMantissa').disabled = !particlesOn;
        this.modalEl.querySelector('#dcsExponent').disabled = !particlesOn;
    }

    syncGrid() {
        const custom = this.modalEl.querySelector('#dcsGrid').value === '自定义';
        const uniform = this.modalEl.querySelector('#dcsUniform').checked;
        ['#dcsRl', '#dcsIs', '#dcsPa', '#dcsUniform'].forEach((id) => {
            this.modalEl.querySelector(id).disabled = !custom;
        });
        if (custom && uniform) {
            const value = this.modalEl.querySelector('#dcsRl').value;
            this.modalEl.querySelector('#dcsIs').value = value;
            this.modalEl.querySelector('#dcsPa').value = value;
            this.modalEl.querySelector('#dcsIs').disabled = true;
            this.modalEl.querySelector('#dcsPa').disabled = true;
        }
    }

    onGridInput(input) {
        const uniform = this.modalEl.querySelector('#dcsUniform').checked;
        if (!uniform || this.modalEl.querySelector('#dcsGrid').value !== '自定义') return;
        if (input.id !== 'dcsRl') return;
        this.modalEl.querySelector('#dcsIs').value = input.value;
        this.modalEl.querySelector('#dcsPa').value = input.value;
    }

    show() {
        if (!this.modalEl) this.render();
        const mount = this.options.mountContainer || document.body;
        this.modalEl.classList.toggle('embedded', mount !== document.body);
        if (mount !== document.body && getComputedStyle(mount).position === 'static') {
            mount.style.position = 'relative';
        }
        this.fill();
        mount.appendChild(this.modalEl);
        document.addEventListener('keydown', this._onEsc);
    }

    hide() {
        document.removeEventListener('keydown', this._onEsc);
        if (this.modalEl && this.modalEl.parentNode) this.modalEl.parentNode.removeChild(this.modalEl);
    }

    handleEsc(e) {
        if (e.key === 'Escape') this.cancel();
    }

    confirm() {
        const q = (id) => this.modalEl.querySelector(id);
        const uncertainty = this.modalEl.querySelector('input[name="dcsUncertainty"]:checked');
        const spr = q('#dcsSpr');
        this.settings = {
            algorithm: q('#dcsAlgorithm').value,
            doseType: q('#dcsDoseType').value,
            sprCurveId: spr && !spr.disabled ? spr.value : '',
            uncertaintyMode: uncertainty ? uncertainty.value : 'particles',
            uncertaintyPercent: q('#dcsPercent').value,
            particleMantissa: q('#dcsMantissa').value,
            particleExponent: q('#dcsExponent').value,
            doseGrid: q('#dcsGrid').value,
            gridRl: q('#dcsRl').value,
            gridIs: q('#dcsIs').value,
            gridPa: q('#dcsPa').value,
            uniformGrid: q('#dcsUniform').checked
        };
        this.hide();
        if (typeof this.options.onConfirm === 'function') this.options.onConfirm({ ...this.settings });
    }

    cancel() {
        this.hide();
        if (typeof this.options.onCancel === 'function') this.options.onCancel();
    }
}

window.DoseCalculationSettingsComponent = DoseCalculationSettingsComponent;
