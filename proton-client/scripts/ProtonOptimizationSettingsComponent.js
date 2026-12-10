// 质子优化设置：迭代与束斑约束、LET、剂量类型、算法，以及可选的扫描机 SPR 曲线。
class ProtonOptimizationSettingsComponent {
    constructor(options = {}) {
        this.options = {
            mountContainer: document.body,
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
            maxIterations: '100',
            maxIterationTime: '40',
            maxSpotMu: '100',
            minSpotMu: '2',
            letOpt: 'off',
            doseType: 'Dose-to-water',
            algorithm: 'PB',
            sprCurveId: '',
            uncertaintyMode: 'percent',
            uncertaintyPercent: '0',
            particleCount: ''
        };
        this.modalEl = null;
        this._onEsc = this.handleEsc.bind(this);
        this.ensureStyles();
    }

    ensureStyles() {
        if (document.getElementById('proton-optimization-settings-styles')) return;
        const style = document.createElement('style');
        style.id = 'proton-optimization-settings-styles';
        style.textContent = `
            .pos-mask {
                position: fixed;
                inset: 0;
                z-index: 10060;
                background: rgba(0, 0, 0, 0.55);
                display: flex;
                align-items: center;
                justify-content: center;
            }
            .pos-mask.embedded { position: absolute; }
            .pos-dialog {
                width: min(680px, calc(100vw - 48px));
                max-height: calc(100vh - 48px);
                background: #1c1c1c;
                border: 1px solid #3a3a3a;
                border-radius: 6px;
                box-shadow: 0 16px 40px rgba(0, 0, 0, 0.45);
                display: flex;
                flex-direction: column;
                color: #e8e8e8;
                font-size: 13px;
                font-family: "Microsoft YaHei", sans-serif;
            }
            .pos-header {
                height: 48px;
                padding: 0 8px 0 18px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                border-bottom: 1px solid #333;
            }
            .pos-header h3 {
                margin: 0;
                font-size: 16px;
                font-weight: 600;
                color: #f5f5f5;
            }
            .pos-close {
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
            .pos-close:hover { background: rgba(255, 255, 255, 0.08); color: #fff; }
            .pos-body {
                padding: 18px 22px 8px;
                overflow: auto;
            }
            .pos-row {
                display: flex;
                align-items: center;
                margin-bottom: 14px;
                min-height: 34px;
            }
            .pos-label {
                width: 112px;
                flex-shrink: 0;
                color: #f0f0f0;
            }
            .pos-field {
                flex: 1;
                min-width: 0;
                display: flex;
                align-items: center;
                gap: 8px;
            }
            .pos-input,
            .pos-select {
                height: 34px;
                border: 1px solid #3a3a3a;
                background: #101010;
                color: #f0f0f0;
                border-radius: 4px;
                padding: 0 10px;
                outline: none;
                font: inherit;
            }
            .pos-input { flex: 1; min-width: 0; }
            .pos-input.short {
                flex: none;
                width: 72px;
                text-align: center;
            }
            .pos-input:focus,
            .pos-select:focus { border-color: #249BD9; }
            .pos-input:disabled { color: #777; background: #161616; }
            .pos-select {
                flex: 1;
                min-width: 0;
                appearance: none;
                background-image: linear-gradient(45deg, transparent 50%, #bdbdbd 50%), linear-gradient(135deg, #bdbdbd 50%, transparent 50%);
                background-position: calc(100% - 16px) 14px, calc(100% - 10px) 14px;
                background-size: 6px 6px, 6px 6px;
                background-repeat: no-repeat;
                background-color: #101010;
                padding-right: 28px;
            }
            .pos-unit { color: #cfcfcf; width: 28px; flex-shrink: 0; }
            .pos-radios { display: flex; align-items: center; gap: 22px; }
            .pos-radio {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                color: #f0f0f0;
                cursor: pointer;
            }
            .pos-radio input { accent-color: #2f89f0; width: 14px; height: 14px; margin: 0; }
            .pos-section {
                margin: 8px 0 14px;
                font-size: 14px;
                font-weight: 600;
                color: #f5f5f5;
            }
            .pos-uncertainty { margin-bottom: 16px; }
            .pos-dialog input[type="number"]::-webkit-outer-spin-button,
            .pos-dialog input[type="number"]::-webkit-inner-spin-button {
                -webkit-appearance: none;
                margin: 0;
            }
            .pos-dialog input[type="number"] {
                -moz-appearance: textfield;
                appearance: textfield;
            }
            .pos-footer {
                display: flex;
                justify-content: flex-end;
                gap: 10px;
                padding: 14px 16px;
                border-top: 1px solid #333;
            }
            .pos-btn {
                height: 32px;
                min-width: 76px;
                padding: 0 16px;
                border: none;
                border-radius: 4px;
                font: inherit;
                cursor: pointer;
            }
            .pos-btn.cancel { background: #4a4a4a; color: #f0f0f0; }
            .pos-btn.cancel:hover { background: #5a5a5a; }
            .pos-btn.ok { background: #249BD9; color: #fff; }
            .pos-btn.ok:hover { background: #1e8ac4; }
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

    render() {
        this.modalEl = document.createElement('div');
        this.modalEl.className = 'pos-mask';
        this.modalEl.innerHTML = `
            <div class="pos-dialog" role="dialog" aria-modal="true" aria-labelledby="posTitle">
                <div class="pos-header">
                    <h3 id="posTitle">优化设置</h3>
                    <button type="button" class="pos-close" data-act="close" aria-label="关闭">&times;</button>
                </div>
                <div class="pos-body">
                    <div class="pos-row">
                        <div class="pos-label">最大迭代次数</div>
                        <div class="pos-field"><input class="pos-input" id="posMaxIter" autocomplete="off"></div>
                    </div>
                    <div class="pos-row">
                        <div class="pos-label">最大迭代时间</div>
                        <div class="pos-field">
                            <input class="pos-input" id="posMaxTime" autocomplete="off">
                            <span class="pos-unit">min</span>
                        </div>
                    </div>
                    <div class="pos-row">
                        <div class="pos-label">束斑最大MU</div>
                        <div class="pos-field">
                            <input class="pos-input" id="posMaxMu" autocomplete="off">
                            <span class="pos-unit">MU</span>
                        </div>
                    </div>
                    <div class="pos-row">
                        <div class="pos-label">束斑最小MU</div>
                        <div class="pos-field">
                            <input class="pos-input" id="posMinMu" autocomplete="off">
                            <span class="pos-unit">MU</span>
                        </div>
                    </div>
                    <div class="pos-row">
                        <div class="pos-label">LET优化</div>
                        <div class="pos-field pos-radios">
                            <label class="pos-radio"><input type="radio" name="posLet" value="off">禁用</label>
                            <label class="pos-radio"><input type="radio" name="posLet" value="on">启用</label>
                        </div>
                    </div>
                    <div class="pos-row">
                        <div class="pos-label">剂量类型</div>
                        <div class="pos-field">
                            <select class="pos-select" id="posDoseType">
                                <option>Dose-to-water</option>
                                <option>Dose-to-medium</option>
                            </select>
                        </div>
                    </div>
                    <div class="pos-row">
                        <div class="pos-label">剂量计算算法</div>
                        <div class="pos-field">
                            <select class="pos-select" id="posAlgorithm">
                                <option>PB</option>
                                <option>MC</option>
                            </select>
                        </div>
                    </div>
                    <div class="pos-row">
                        <div class="pos-label">SPR曲线</div>
                        <div class="pos-field">
                            <select class="pos-select" id="posSpr"></select>
                        </div>
                    </div>
                    <div class="pos-section">剂量计算不确定性</div>
                    <div class="pos-uncertainty">
                        <label class="pos-radio">
                            <input type="radio" name="posUncertainty" value="percent">
                            <span>不确定度设置</span>
                            <input class="pos-input short" id="posUncertainty" autocomplete="off">
                            <span class="pos-unit">%</span>
                        </label>
                    </div>
                    <div class="pos-uncertainty">
                        <label class="pos-radio">
                            <input type="radio" name="posUncertainty" value="particles">
                            <span>剂量计算粒子数</span>
                            <input class="pos-input short" id="posParticles" autocomplete="off">
                        </label>
                    </div>
                </div>
                <div class="pos-footer">
                    <button type="button" class="pos-btn cancel" data-act="cancel">取消</button>
                    <button type="button" class="pos-btn ok" data-act="ok">确定</button>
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
        this.modalEl.querySelectorAll('input[name="posUncertainty"]').forEach((input) => {
            input.addEventListener('change', () => this.syncUncertainty());
        });
    }

    fill() {
        const s = this.settings;
        const q = (id) => this.modalEl.querySelector(id);
        q('#posMaxIter').value = s.maxIterations;
        q('#posMaxTime').value = s.maxIterationTime;
        q('#posMaxMu').value = s.maxSpotMu;
        q('#posMinMu').value = s.minSpotMu;
        this.modalEl.querySelectorAll('input[name="posLet"]').forEach((input) => {
            input.checked = input.value === s.letOpt;
        });
        q('#posDoseType').value = s.doseType;
        q('#posAlgorithm').value = s.algorithm;
        const curves = this.scannerCurves();
        const known = curves.some((c) => c.id === s.sprCurveId);
        if (!known) s.sprCurveId = '';
        q('#posSpr').innerHTML = '<option value=""></option>' + curves.map((c) => {
            return '<option value="' + this.esc(c.id) + '">' + this.esc(c.name) + '</option>';
        }).join('');
        q('#posSpr').value = s.sprCurveId;
        this.modalEl.querySelectorAll('input[name="posUncertainty"]').forEach((input) => {
            input.checked = input.value === s.uncertaintyMode;
        });
        q('#posUncertainty').value = s.uncertaintyPercent;
        q('#posParticles').value = s.particleCount;
        this.syncUncertainty();
    }

    syncUncertainty() {
        const mode = this.modalEl.querySelector('input[name="posUncertainty"]:checked').value;
        const particlesOn = mode === 'particles';
        const percent = this.modalEl.querySelector('#posUncertainty');
        const particles = this.modalEl.querySelector('#posParticles');
        percent.disabled = particlesOn;
        particles.hidden = !particlesOn;
        particles.disabled = !particlesOn;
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
        const letInput = this.modalEl.querySelector('input[name="posLet"]:checked');
        const uncertainty = this.modalEl.querySelector('input[name="posUncertainty"]:checked');
        this.settings = {
            maxIterations: q('#posMaxIter').value,
            maxIterationTime: q('#posMaxTime').value,
            maxSpotMu: q('#posMaxMu').value,
            minSpotMu: q('#posMinMu').value,
            letOpt: letInput ? letInput.value : 'off',
            doseType: q('#posDoseType').value,
            algorithm: q('#posAlgorithm').value,
            sprCurveId: q('#posSpr').value,
            uncertaintyMode: uncertainty ? uncertainty.value : 'percent',
            uncertaintyPercent: q('#posUncertainty').value,
            particleCount: q('#posParticles').value
        };
        this.hide();
        if (typeof this.options.onConfirm === 'function') this.options.onConfirm({ ...this.settings });
    }

    cancel() {
        this.hide();
        if (typeof this.options.onCancel === 'function') this.options.onCancel();
    }
}

window.ProtonOptimizationSettingsComponent = ProtonOptimizationSettingsComponent;
