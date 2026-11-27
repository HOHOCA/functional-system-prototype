/**
 * 文件信息组件（公共）
 * 展示序列/文件元数据；CT 扫描设备旁可打开「图像属性」弹窗。
 *
 * 用法：
 *   new FileInfoComponent('fileInfo', { type: 'CT' });
 *   fileInfoComponent.setType('RTSTRUCT');
 *   fileInfoComponent.setFields([...]);
 */
class FileInfoComponent {
    static DEFAULT_DATA = {
        CT: {
            title: '文件信息',
            fields: [
                { label: '数据类型', value: 'CT' },
                { label: '扫描设备', value: 'GE MEDICAL SYSTEMS', editable: true },
                { label: '患者摆位', value: 'Head First-Prone' },
                { label: '图像层数', value: '185' },
                { label: '拍摄时间', value: '2025-10-01 10:00:00' },
                { label: '序列号', value: '3' },
                { label: '序列ID', value: '1.2.586.698.5588456.636851.5' },
                { label: '序列描述', value: 'CT SIMoooooooooooooooo' },
                { label: '检查描述', value: 'xxxxx' }
            ]
        },
        RTSTRUCT: {
            title: '文件信息',
            fields: [
                { label: '数据类型', value: 'RTStruct' },
                { label: '创建者', value: 'xxxx' },
                { label: '创建时间', value: '2025-10-01 10:00:00' },
                { label: '序列号', value: '3' },
                { label: '序列ID', value: '1.2.586.698.5588456.636851.5' },
                { label: '序列描述', value: 'CT SIMoooooooooooooooo' },
                { label: '检查描述', value: 'xxxxx' },
                { label: '审批人', value: 'NONE' },
                { label: '审批时间', value: '2025-10-01 10:00:00' }
            ]
        },
        RTPLAN: {
            title: '文件信息',
            fields: [
                { label: '数据类型', value: 'RTPlan' },
                { label: '计划名称', value: 'Pelvis4ARC' },
                { label: '计划描述', value: 'xxxxxx' },
                { label: '治疗机器', value: 'Halycen' },
                { label: '辐射类型', value: 'PHOTON' },
                { label: '治疗技术', value: 'mARC' },
                { label: '剂型处方', value: '靶区_PTV，总剂量-5040，分次数-28' },
                { label: '审批人', value: 'xxxx' },
                { label: '审批时间', value: '2025-10-01 10:00:00' }
            ]
        }
    };

    static DENSITY_CURVES = {
        'GE MEDICAL SYSTEMS': [
            [-1024, 0.001],
            [-741, 0.29],
            [-86, 0.95],
            [0, 1],
            [45, 1.05],
            [230, 1.14],
            [900, 1.52],
            [1600, 1.9]
        ],
        SIEMENS: [
            [-1024, 0],
            [-820, 0.18],
            [-200, 0.86],
            [0, 1],
            [120, 1.1],
            [480, 1.32],
            [1100, 1.74],
            [2000, 2.22]
        ],
        PHILIPS: [
            [-1000, 0.01],
            [-480, 0.5],
            [-70, 0.96],
            [0, 1],
            [70, 1.06],
            [280, 1.17],
            [750, 1.42],
            [1500, 1.84]
        ]
    };

    constructor(containerId, options = {}) {
        this.containerId = containerId;
        this.options = Object.assign({
            prefix: '',
            title: '文件信息',
            type: 'CT',
            dataMap: null,
            showModal: true,
            ctImageLabel: 'CT 65',
            onConfirm: null
        }, options);

        this.dataMap = Object.assign({}, FileInfoComponent.DEFAULT_DATA, this.options.dataMap || {});
        this.currentType = this.options.type;
        this.fields = null;
        this.modalId = `${this.options.prefix}imagePropertiesModal`;
        this.uid = `${this.options.prefix}fileInfo_${Math.random().toString(36).slice(2, 8)}`;

        this.injectStyles();
        this.ensureModal();
        this.render();
        this.setType(this.currentType);
    }

    injectStyles() {
        if (document.getElementById('file-info-component-style')) return;
        const style = document.createElement('style');
        style.id = 'file-info-component-style';
        style.textContent = `

            .mozi-ui-icon-close-x { width: 12px; height: 12px; pointer-events: none; }
            .file-info-component {
                display: flex;
                flex-direction: column;
                min-height: 0;
                box-sizing: border-box;
            }
            .file-info-component .file-info-title {
                color: #ffffff;
                font-size: 14px;
                margin: 0 0 10px 0;
                font-weight: 600;
            }
            .file-info-component .info-grid {
                display: flex;
                flex-direction: column;
                gap: 6px;
            }
            .file-info-component .info-item {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 4px 0;
                gap: 12px;
            }
            .file-info-component .info-item .label {
                color: #888888;
                font-size: 12px;
                flex-shrink: 0;
            }
            .file-info-component .info-item .value {
                color: #ffffff;
                font-size: 12px;
                font-weight: 400;
                display: flex;
                align-items: center;
                justify-content: flex-end;
                gap: 8px;
                min-width: 0;
                text-align: right;
                word-break: break-all;
            }
            .file-info-component .edit-icon-btn {
                background: transparent;
                border: none;
                cursor: pointer;
                padding: 0;
                width: 18px;
                height: 18px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .file-info-component .edit-icon-btn .mozi-ui-icon-edit-props,
            .file-info-component .edit-icon-btn .mozi-ui-icon-ch-edit {
                width: 14px;
                height: 14px;
            }
            .file-info-component .edit-icon-btn:hover {
                opacity: 0.85;
            }

            .modal-dialog.image-properties-dialog {
                width: 560px;
                max-width: 92vw;
                max-height: 90vh;
                overflow: hidden;
                display: flex;
                flex-direction: column;
                box-sizing: border-box;
            }
            .modal-dialog.image-properties-dialog .modal-header,
            .modal-dialog.image-properties-dialog .modal-footer {
                flex: 0 0 auto;
            }
            .modal-dialog.image-properties-dialog .modal-body {
                flex: 1 1 auto;
                min-height: 0;
                overflow: auto;
                padding: 16px 20px 12px;
            }
            .modal-dialog.image-properties-dialog .ip-context {
                display: flex;
                align-items: baseline;
                gap: 12px;
                margin: 0 0 16px;
            }
            .modal-dialog.image-properties-dialog .ip-context-label {
                color: #888;
                font-size: 13px;
                flex-shrink: 0;
            }
            .modal-dialog.image-properties-dialog .ip-context-value {
                color: #fff;
                font-size: 13px;
            }
            .modal-dialog.image-properties-dialog .form-group {
                margin-bottom: 14px;
            }
            .modal-dialog.image-properties-dialog .form-input {
                box-sizing: border-box;
                width: 100%;
                background: #1e1e1e;
                color: #fff;
            }
            .modal-dialog.image-properties-dialog .form-hint {
                display: block;
                margin: 8px 0 0;
                padding: 0;
                background: none;
                border-radius: 0;
                color: #888;
                font-size: 12px;
                line-height: 1.5;
            }
            .modal-dialog.image-properties-dialog .ip-chart {
                height: 220px;
                background: #141414;
                border: 1px solid #3a3a3a;
                border-radius: 4px;
                overflow: hidden;
            }
            .modal-dialog.image-properties-dialog .ip-chart canvas {
                display: block;
                width: 100%;
                height: 100%;
            }
        `;
        document.head.appendChild(style);
    }

    getContainer() {
        return document.getElementById(this.containerId);
    }

    render() {
        const container = this.getContainer();
        if (!container) return;

        container.classList.add('file-info', 'file-info-component');
        container.innerHTML = `
            <h4 class="file-info-title">${this.options.title}</h4>
            <div class="info-grid" id="${this.uid}_grid"></div>
        `;
    }

    setType(type) {
        this.currentType = type;
        const pack = this.dataMap[type];
        if (!pack) return;
        this.options.title = pack.title || this.options.title;
        const titleEl = this.getContainer()?.querySelector('.file-info-title');
        if (titleEl) titleEl.textContent = this.options.title;
        this.setFields(pack.fields || []);
    }

    setFields(fields) {
        this.fields = Array.isArray(fields) ? fields : [];
        const grid = document.getElementById(`${this.uid}_grid`);
        if (!grid) return;

        grid.innerHTML = this.fields.map((field, index) => {
            const label = field.label || '';
            const value = field.value == null ? '' : String(field.value);
            if (field.editable) {
                return `
                    <div class="info-item">
                        <span class="label">${label}</span>
                        <span class="value">
                            <span data-role="editable-value">${value}</span>
                            <button type="button" class="edit-icon-btn" data-role="edit-props" data-field-index="${index}" title="更改图像属性">
                                <span class="mozi-ui-icon mozi-ui-icon-edit-props" aria-hidden="true"></span>
                            </button>
                        </span>
                    </div>
                `;
            }
            return `
                <div class="info-item">
                    <span class="label">${label}</span>
                    <span class="value">${value}</span>
                </div>
            `;
        }).join('');

        grid.querySelectorAll('[data-role="edit-props"]').forEach((btn) => {
            btn.addEventListener('click', () => this.openImageProperties());
        });
    }

    ensureModal() {
        if (!this.options.showModal) return;
        if (document.getElementById(this.modalId)) return;

        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.id = this.modalId;
        modal.style.display = 'none';
        modal.innerHTML = `
            <div class="modal-dialog image-properties-dialog">
                <div class="modal-header">
                    <h3>图像属性</h3>
                    <button type="button" class="modal-close" data-role="close" title="关闭" aria-label="关闭"><span class="mozi-ui-icon mozi-ui-icon-close-x" aria-hidden="true"></span></button>
                </div>
                <div class="modal-body">
                    <div class="ip-context">
                        <span class="ip-context-label">CT图像</span>
                        <span class="ip-context-value" data-role="ct-image">${this.options.ctImageLabel}</span>
                    </div>
                    <div class="form-group">
                        <label>扫描设备</label>
                        <select class="form-input" data-role="scan-device">
                            <option value="GE MEDICAL SYSTEMS">GE MEDICAL SYSTEMS</option>
                            <option value="SIEMENS">SIEMENS</option>
                            <option value="PHILIPS">PHILIPS</option>
                        </select>
                        <p class="form-hint">已按 DICOM 自动匹配，可手动更换。更换后使用该设备的电子密度曲线。</p>
                    </div>
                    <div class="ip-chart">
                        <canvas data-role="density-chart"></canvas>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-role="cancel">取消</button>
                    <button type="button" class="btn btn-primary" data-role="confirm">确定</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const close = () => { modal.style.display = 'none'; };
        modal.querySelector('[data-role="close"]').addEventListener('click', close);
        modal.querySelector('[data-role="cancel"]').addEventListener('click', close);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) close();
        });
        modal.querySelector('[data-role="confirm"]').addEventListener('click', () => {
            const select = modal.querySelector('[data-role="scan-device"]');
            const device = select ? select.value : '';
            const valueEl = this.getContainer()?.querySelector('[data-role="editable-value"]');
            if (valueEl && device) valueEl.textContent = device;
            if (typeof this.options.onConfirm === 'function') {
                this.options.onConfirm({ scanDevice: device });
            }
            close();
        });
        const select = modal.querySelector('[data-role="scan-device"]');
        if (select) {
            select.addEventListener('change', () => {
                if (modal.style.display !== 'none') this.drawChart();
            });
        }
        window.addEventListener('resize', () => {
            if (modal.style.display === 'flex') this.drawChart();
        });
    }

    openImageProperties() {
        if (!this.options.showModal) return;
        const modal = document.getElementById(this.modalId);
        if (!modal) return;

        const valueEl = this.getContainer()?.querySelector('[data-role="editable-value"]');
        const select = modal.querySelector('[data-role="scan-device"]');
        if (select && valueEl) {
            const current = valueEl.textContent.trim();
            const opts = [...select.options];
            const match = opts.find((o) => o.value === current || o.textContent.trim() === current);
            if (match) select.value = match.value;
        }

        modal.style.display = 'flex';
        requestAnimationFrame(() => this.drawChart());
    }

    densityPoints() {
        const modal = document.getElementById(this.modalId);
        const select = modal && modal.querySelector('[data-role="scan-device"]');
        const key = select ? select.value : 'GE MEDICAL SYSTEMS';
        return FileInfoComponent.DENSITY_CURVES[key] || FileInfoComponent.DENSITY_CURVES['GE MEDICAL SYSTEMS'];
    }

    drawChart(attempt) {
        const modal = document.getElementById(this.modalId);
        const canvas = modal && modal.querySelector('[data-role="density-chart"]');
        if (!canvas || modal.style.display === 'none') return;
        const parent = canvas.parentElement;
        const w = parent.clientWidth;
        const h = parent.clientHeight;
        if (w < 20 || h < 20) {
            if ((attempt || 0) < 3) requestAnimationFrame(() => this.drawChart((attempt || 0) + 1));
            return;
        }

        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.fillStyle = '#141414';
        ctx.fillRect(0, 0, w, h);

        const pad = { l: 58, r: 28, t: 28, b: 36 };
        const plotW = Math.max(10, w - pad.l - pad.r);
        const plotH = Math.max(10, h - pad.t - pad.b);
        const pts = this.densityPoints();
        let xMin = -1000;
        let xMax = 1600;
        let yMin = 0;
        let yMax = 2;
        if (pts.length) {
            const xs = pts.map((p) => p[0]);
            const ys = pts.map((p) => p[1]);
            let loX = Math.min.apply(null, xs.concat([0]));
            let hiX = Math.max.apply(null, xs);
            let loY = Math.min.apply(null, ys.concat([0]));
            let hiY = Math.max.apply(null, ys);
            const yPad = Math.max(0.5, (hiY - loY) * 0.2);
            loY -= yPad;
            hiY += yPad;
            const xsSpan = this.niceSpan(loX, hiX);
            const ysSpan = this.niceSpan(loY, hiY);
            xMin = xsSpan[0];
            xMax = xsSpan[1];
            yMin = ysSpan[0];
            yMax = ysSpan[1];
        }

        ctx.font = '11px "Microsoft YaHei", sans-serif';
        ctx.strokeStyle = '#303030';
        ctx.lineWidth = 1;
        ctx.fillStyle = '#8a8a8a';
        for (let i = 0; i <= 5; i += 1) {
            const y = pad.t + plotH - (plotH * i) / 5;
            const x = pad.l + (plotW * i) / 5;
            ctx.beginPath();
            ctx.moveTo(pad.l, y);
            ctx.lineTo(pad.l + plotW, y);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x, pad.t);
            ctx.lineTo(x, pad.t + plotH);
            ctx.stroke();
            const yv = yMin + ((yMax - yMin) * i) / 5;
            const xv = xMin + ((xMax - xMin) * i) / 5;
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.fillText(this.tickLabel(yv), pad.l - 6, y);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillText(this.tickLabel(xv), x, pad.t + plotH + 6);
        }

        ctx.strokeStyle = '#6a6a6a';
        ctx.beginPath();
        ctx.moveTo(pad.l, pad.t);
        ctx.lineTo(pad.l, pad.t + plotH);
        ctx.lineTo(pad.l + plotW, pad.t + plotH);
        ctx.stroke();

        if (xMin < 0 && xMax > 0) {
            const zx = pad.l + ((0 - xMin) / (xMax - xMin)) * plotW;
            ctx.strokeStyle = '#4a4a4a';
            ctx.beginPath();
            ctx.moveTo(zx, pad.t);
            ctx.lineTo(zx, pad.t + plotH);
            ctx.stroke();
        }

        ctx.fillStyle = '#d5d5d5';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.font = '13px "Microsoft YaHei", sans-serif';
        ctx.fillText('HU转相对电子密度', pad.l + plotW / 2, 6);

        ctx.save();
        ctx.translate(14, pad.t + plotH / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillStyle = '#9a9a9a';
        ctx.font = '12px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('相对电子密度', 0, 0);
        ctx.restore();

        ctx.fillStyle = '#9a9a9a';
        ctx.font = '12px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText('HU', w - 8, h - 6);

        if (!pts.length) return;
        ctx.beginPath();
        ctx.strokeStyle = '#3ec6ef';
        ctx.lineWidth = 1.6;
        pts.forEach((p, i) => {
            const x = pad.l + ((p[0] - xMin) / (xMax - xMin)) * plotW;
            const y = pad.t + plotH - ((p[1] - yMin) / (yMax - yMin)) * plotH;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.stroke();
    }

    niceStep(rough) {
        if (!(rough > 0)) return 1;
        const pow = Math.pow(10, Math.floor(Math.log10(rough)));
        const n = rough / pow;
        const f = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
        return f * pow;
    }

    niceSpan(min, max) {
        if (min === max) {
            min -= 1;
            max += 1;
        }
        const step = this.niceStep((max - min) / 5);
        const lo = Math.floor(min / step) * step;
        let hi = Math.ceil(max / step) * step;
        if (hi === lo) hi = lo + step;
        return [lo, hi];
    }

    tickLabel(v) {
        const a = Math.abs(v);
        if (a >= 100) return String(Math.round(v));
        if (a >= 10) return String(Math.round(v * 10) / 10);
        return String(Math.round(v * 100) / 100);
    }
}

window.FileInfoComponent = FileInfoComponent;
