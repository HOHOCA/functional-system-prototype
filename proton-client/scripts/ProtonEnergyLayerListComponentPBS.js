/**
 * Proton Energy Layer List Component (PBS)
 * - 只读展示：某个射束内的能量层表格（原型数据可对齐产品截图）
 *
 * Columns:
 * 1) 序号（0 起，与截图一致）
 * 2) 机架角[°]
 * 3) 能量[MeV]
 * 4) MU
 * 5) 权重[%]（展示为 0.02 形式）
 * 6) 束斑数量（强调色）
 * 7) 最小束斑跳数[MU/fx]
 * 8) 最大束斑跳数[MU/fx]
 * 9) 扫描次数
 */
(function (global) {
    if (!global) return;

    /** 截图中表格前 8 行（序号 0–7） */
    const DEMO_LAYERS_FROM_SCREENSHOT = [
        { index: 0, energyMeV: 174.42, mu: 7.6302, weightPercent: 0.02, spotCount: 1, minSpotJump: 7.6302, maxSpotJump: 7.6302, scanCount: 1 },
        { index: 1, energyMeV: 171.95, mu: 15.9167, weightPercent: 0.04, spotCount: 2, minSpotJump: 7.8096, maxSpotJump: 8.1071, scanCount: 1 },
        { index: 2, energyMeV: 169.43, mu: 15.6492, weightPercent: 0.04, spotCount: 2, minSpotJump: 7.7730, maxSpotJump: 7.8762, scanCount: 1 },
        { index: 3, energyMeV: 166.92, mu: 40.4931, weightPercent: 0.11, spotCount: 4, minSpotJump: 6.9754, maxSpotJump: 15.8094, scanCount: 1 },
        { index: 4, energyMeV: 164.39, mu: 57.9033, weightPercent: 0.16, spotCount: 7, minSpotJump: 6.0177, maxSpotJump: 10.6621, scanCount: 1 },
        { index: 5, energyMeV: 161.82, mu: 69.4574, weightPercent: 0.20, spotCount: 8, minSpotJump: 4.4249, maxSpotJump: 13.3646, scanCount: 1 },
        { index: 6, energyMeV: 159.22, mu: 129.3881, weightPercent: 0.37, spotCount: 14, minSpotJump: 5.9624, maxSpotJump: 16.2839, scanCount: 1 },
        { index: 7, energyMeV: 156.59, mu: 211.5749, weightPercent: 0.60, spotCount: 18, minSpotJump: 5.1874, maxSpotJump: 35.8997, scanCount: 1 }
    ];

    /** 截图顶部汇总（与整束统计一致；表格仅展示前若干行） */
    const DEMO_SUMMARY_FROM_SCREENSHOT = {
        energyLayerTotal: 35,
        spotCountTotal: 3402,
        minSpotMu: 2.0001,
        maxSpotMu: 124.9409
    };

    /** 前 8 行与截图一致；第 9–35 行为原型补轨，与「能量层总计: 35」一致 */
    function buildDemoLayers35() {
        const randomSortedUniqueAngles5 = (() => {
            const set = new Set();
            while (set.size < 5) set.add(Math.floor(Math.random() * 3600) / 10);
            return Array.from(set).sort((a, b) => a - b);
        })();
        const pickAngleByRowIndex = (i) => {
            // 35 行按 5 个角度分段重复，保证整体升序且允许重复
            const idx = Math.min(4, Math.floor((i * 5) / 35));
            return randomSortedUniqueAngles5[idx];
        };
        const out = DEMO_LAYERS_FROM_SCREENSHOT.map((row, i) => ({ ...row, gantryAngleDeg: pickAngleByRowIndex(i) }));
        const lastShot = out[out.length - 1];
        let lastEnergy = lastShot.energyMeV;
        for (let i = 8; i < 35; i++) {
            const step = i - 7;
            lastEnergy = Number((lastEnergy - 2.18 - (step % 4) * 0.07).toFixed(2));
            const mu = Number((195.0 - step * 4.85 + (step % 3) * 0.02).toFixed(4));
            const weightPercent = Number(Math.min(5.99, 0.62 + step * 0.155).toFixed(2));
            const spotCount = Math.max(1, 20 + step * 11 + (step % 6) * 3);
            const minSpotJump = Number((2.8 + (step % 9) * 0.42 + step * 0.03).toFixed(4));
            const maxSpotJump = Number((minSpotJump + 12 + (step % 13) * 1.1).toFixed(4));
            out.push({
                index: i,
                gantryAngleDeg: pickAngleByRowIndex(i),
                energyMeV: lastEnergy,
                mu,
                weightPercent,
                spotCount,
                minSpotJump,
                maxSpotJump,
                scanCount: 1
            });
        }
        return out;
    }

    const DEMO_LAYERS_DEFAULT = buildDemoLayers35();

    class ProtonEnergyLayerListComponentPBS {
        constructor(containerId, options = {}) {
            this.containerId = containerId;
            this.container = typeof containerId === 'string' ? document.getElementById(containerId) : containerId;

            // 注意：末尾 ...options 可能传入 layers: undefined，会覆盖前面的默认数组，导致 tbody 为空。
            this.options = {
                prefix: options.prefix || '',
                beamName: options.beamName || 'Beam 1',
                beamOptions: Array.isArray(options.beamOptions) ? options.beamOptions : ['Beam 1', 'Beam 2'],
                summary: options.summary != null ? options.summary : { ...DEMO_SUMMARY_FROM_SCREENSHOT },
                layers: Array.isArray(options.layers) ? options.layers : DEMO_LAYERS_DEFAULT.slice(),
                onBeamChange: typeof options.onBeamChange === 'function' ? options.onBeamChange : null,
                ...options
            };
            if (!Array.isArray(this.options.layers)) {
                this.options.layers = DEMO_LAYERS_DEFAULT.slice();
            }
            if (this.options.summary == null || typeof this.options.summary !== 'object') {
                this.options.summary = { ...DEMO_SUMMARY_FROM_SCREENSHOT };
            }

            if (!this.container) {
                // eslint-disable-next-line no-console
                console.error('ProtonEnergyLayerListComponentPBS: 容器不存在', containerId);
                return;
            }

            this.ensureStyles();
            this.render();
            this.bindToolbar();
            this.renderRows();
        }

        getColumns() {
            const all = [
                { key: 'index', label: '序号', className: 'pel-col-index' },
                { key: 'gantry', label: '机架角[°]', className: 'pel-col-gantry' },
                { key: 'energy', label: '能量[MeV]', width: '110px' },
                { key: 'mu', label: 'MU', width: '110px' },
                { key: 'weight', label: '权重[%]', width: '90px' },
                { key: 'spotCount', label: '束斑数量', width: '100px' },
                { key: 'minSpot', label: '最小束斑跳数[MU/fx]', width: '170px' },
                { key: 'maxSpot', label: '最大束斑跳数[MU/fx]', width: '170px' },
                { key: 'scanCount', label: '扫描次数', width: '100px' }
            ];
            if (!Array.isArray(this.options.columns) || !this.options.columns.length) return all;
            return this.options.columns
                .map((key) => all.find((col) => col.key === key))
                .filter(Boolean);
        }

        setBeam({ beamName, beamOptions, layers, summary } = {}) {
            if (typeof beamName === 'string') this.options.beamName = beamName;
            if (Array.isArray(beamOptions)) this.options.beamOptions = beamOptions;
            if (Array.isArray(layers)) this.options.layers = layers;
            if (summary != null) this.options.summary = summary;
            this.syncBeamSelect();
            this.renderSummary();
            this.renderRows();
        }

        setLayers(layers) {
            this.options.layers = Array.isArray(layers) ? layers : [];
            this.renderRows();
        }

        setSummary(summary) {
            if (summary && typeof summary === 'object') this.options.summary = summary;
            this.renderSummary();
        }

        setSelectedIndex(index) {
            this.options.selectedIndex = index;
            this.renderRows();
        }

        ensureStyles() {
            const styleId = `${this.options.prefix}protonEnergyLayerListStyles`;
            if (document.getElementById(styleId)) return;

            const style = document.createElement('style');
            style.id = styleId;
            style.textContent = `
                .proton-energy-layer-list {
                    width: 100%;
                    height: 100%;
                    display: flex;
                    flex-direction: column;
                    background: #0b0b0b;
                    color: #ddd;
                    font-size: 12px;
                    border: 1px solid #2a2a2a;
                    border-radius: 4px;
                    overflow: hidden;
                }

                .pel-toolbar {
                    display: flex;
                    align-items: center;
                    flex-wrap: wrap;
                    gap: 16px 24px;
                    padding: 8px 10px;
                    background: #141414;
                    border-bottom: 1px solid #2a2a2a;
                    flex-shrink: 0;
                }

                .pel-toolbar-beam {
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    color: #cfcfcf;
                }

                .pel-toolbar-beam label {
                    white-space: nowrap;
                    color: #9ca3af;
                }

                .pel-beam-select {
                    min-width: 120px;
                    height: 24px;
                    padding: 0 22px 0 8px;
                    border-radius: 3px;
                    border: 1px solid #3a3a3a;
                    background: #0e0e0e;
                    color: #e5e7eb;
                    font-size: 12px;
                    font-family: inherit;
                    appearance: none;
                    background-image:
                        linear-gradient(45deg, transparent 50%, #777 50%),
                        linear-gradient(135deg, #777 50%, transparent 50%);
                    background-position:
                        calc(100% - 11px) 9px,
                        calc(100% - 6px) 9px;
                    background-size: 5px 5px, 5px 5px;
                    background-repeat: no-repeat;
                    outline: none;
                }

                .pel-beam-select:focus {
                    border-color: rgba(74, 158, 255, 0.55);
                }

                .pel-toolbar-stats {
                    display: flex;
                    flex-wrap: wrap;
                    align-items: center;
                    gap: 20px;
                    color: #cfcfcf;
                }

                .pel-toolbar-stats span {
                    white-space: nowrap;
                }

                .pel-toolbar-stats strong {
                    font-weight: 600;
                    color: #e5e7eb;
                }

                .proton-energy-layer-list-table-wrap {
                    flex: 1;
                    overflow: auto;
                    background: #070707;
                }

                .proton-energy-layer-list-table {
                    width: 100%;
                    border-collapse: collapse;
                    table-layout: fixed;
                    min-width: ${Array.isArray(this.options.columns) && this.options.columns.length ? '720px' : '1190px'};
                    font-size: 12px;
                }

                .proton-energy-layer-list-table thead th {
                    position: sticky;
                    top: 0;
                    z-index: 2;
                    background: #1a1a1a;
                    color: #cfcfcf;
                    font-weight: 500;
                    border-bottom: 1px solid #333;
                    padding: 8px 10px;
                    text-align: left;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }

                .proton-energy-layer-list-table tbody td {
                    padding: 8px 10px;
                    border-bottom: 1px solid #1f1f1f;
                    color: #d9d9d9;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }

                .proton-energy-layer-list-table tbody tr {
                    background: #060606;
                }

                .proton-energy-layer-list-table tbody tr:hover {
                    background: #0f0f0f;
                }

                .pel-col-index {
                    width: 56px;
                    min-width: 56px;
                    text-align: left;
                    color: #bdbdbd;
                }

                .pel-col-gantry {
                    width: 90px;
                    min-width: 90px;
                    text-align: left;
                    color: #bdbdbd;
                }

                .pel-num {
                    text-align: left;
                }

                .pel-spot {
                    color: #4a9eff;
                    font-weight: 500;
                }

                .pel-empty {
                    padding: 36px 10px;
                    text-align: center;
                    color: #888;
                }

                .proton-energy-layer-list-table tbody tr.pel-row-selected {
                    background: #1d3344;
                }

                .proton-energy-layer-list-table tbody tr.pel-row-selected td {
                    color: #fff;
                }

                .pel-toolbar-actions {
                    margin-left: auto;
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                }

                .pel-toolbar-action {
                    padding: 3px 8px;
                    border: 1px solid #666;
                    border-radius: 3px;
                    background: transparent;
                    color: #ddd;
                    font-size: 12px;
                    font-family: inherit;
                    cursor: pointer;
                }
            `;
            document.head.appendChild(style);
        }

        render() {
            const sum = this.options.summary || DEMO_SUMMARY_FROM_SCREENSHOT;
            const beamOpts = this.options.beamOptions;
            const sel = (beamOpts || [])
                .map(b => {
                    const selected = String(b) === String(this.options.beamName) ? ' selected' : '';
                    return `<option value="${this.escapeAttr(b)}"${selected}>${this.escapeHtml(b)}</option>`;
                })
                .join('');

            const showBeamSelect = this.options.showBeamSelect !== false;
            const columns = this.getColumns();
            const headerHtml = columns.map((col) => {
                const cls = col.className ? ` class="${col.className}"` : '';
                const width = col.width ? ` style="width: ${col.width};"` : '';
                return `<th${cls}${width}>${col.label}</th>`;
            }).join('');
            const beamHtml = showBeamSelect
                ? `<div class="pel-toolbar-beam">
                            <label for="${this.options.prefix}pelBeamSelect">射束</label>
                            <select id="${this.options.prefix}pelBeamSelect" class="pel-beam-select" aria-label="射束" title="射束">
                                ${sel}
                            </select>
                        </div>`
                : '';
            const actionsHtml = this.options.toolbarActionsHtml
                ? `<div class="pel-toolbar-actions">${this.options.toolbarActionsHtml}</div>`
                : '';

            this.container.innerHTML = `
                <div class="proton-energy-layer-list">
                    <div class="pel-toolbar">
                        ${beamHtml}
                        <div class="pel-toolbar-stats" data-role="pel-summary-stats">
                            <span>能量层总计: <strong data-role="pel-stat-layers">${this.escapeHtml(sum.energyLayerTotal)}</strong></span>
                            <span>束斑数量总计: <strong data-role="pel-stat-spots">${this.escapeHtml(sum.spotCountTotal)}</strong></span>
                            <span>最小束斑跳数/最大束斑跳数: <strong data-role="pel-stat-minmax">${this.escapeHtml(`${sum.minSpotMu}/${sum.maxSpotMu}`)}</strong></span>
                        </div>
                        ${actionsHtml}
                    </div>
                    <div class="proton-energy-layer-list-table-wrap">
                        <table class="proton-energy-layer-list-table" id="${this.options.prefix}protonEnergyLayerTable">
                            <thead>
                                <tr>${headerHtml}</tr>
                            </thead>
                            <tbody id="${this.options.prefix}protonEnergyLayerTableBody"></tbody>
                        </table>
                    </div>
                </div>
            `;
        }

        bindToolbar() {
            const sel = this.container.querySelector(`#${this.options.prefix}pelBeamSelect`);
            if (!sel) return;
            sel.addEventListener('change', () => {
                this.options.beamName = sel.value;
                if (this.options.onBeamChange) {
                    this.options.onBeamChange(sel.value);
                }
            });
        }

        syncBeamSelect() {
            const sel = this.container.querySelector(`#${this.options.prefix}pelBeamSelect`);
            if (!sel) return;
            const html = (this.options.beamOptions || [])
                .map(b => {
                    const selected = String(b) === String(this.options.beamName) ? ' selected' : '';
                    return `<option value="${this.escapeAttr(b)}"${selected}>${this.escapeHtml(b)}</option>`;
                })
                .join('');
            sel.innerHTML = html;
        }

        renderSummary() {
            const sum = this.options.summary || {};
            const layersEl = this.container.querySelector('[data-role="pel-stat-layers"]');
            const spotsEl = this.container.querySelector('[data-role="pel-stat-spots"]');
            const minmaxEl = this.container.querySelector('[data-role="pel-stat-minmax"]');
            if (layersEl) layersEl.textContent = sum.energyLayerTotal ?? '';
            if (spotsEl) spotsEl.textContent = sum.spotCountTotal ?? '';
            if (minmaxEl) minmaxEl.textContent = `${sum.minSpotMu ?? ''}/${sum.maxSpotMu ?? ''}`;
        }

        renderRows() {
            const tbody = this.container.querySelector(`#${this.options.prefix}protonEnergyLayerTableBody`);
            if (!tbody) return;

            const layers = Array.isArray(this.options.layers) ? this.options.layers : [];
            const columns = this.getColumns();
            if (!layers.length) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="${columns.length}" class="pel-empty">暂无能量层数据</td>
                    </tr>
                `;
                return;
            }

            const fmt = (v, digits = 4) => {
                const n = typeof v === 'number' ? v : Number.parseFloat(String(v ?? '').trim());
                if (!Number.isFinite(n)) return String(v ?? '');
                return n.toFixed(digits);
            };

            const fmtWeight = (v) => {
                const n = typeof v === 'number' ? v : Number.parseFloat(String(v ?? '').trim());
                if (!Number.isFinite(n)) return String(v ?? '');
                return n.toFixed(2);
            };

            const fmtAngle = (v) => {
                const n = typeof v === 'number' ? v : Number.parseFloat(String(v ?? '').trim());
                if (!Number.isFinite(n)) return String(v ?? '');
                // 固定 1 位小数：例如 8 -> 8.0
                return n.toFixed(1);
            };

            const wrap = this.container.querySelector('.proton-energy-layer-list-table-wrap');
            const scrollTop = wrap ? wrap.scrollTop : 0;

            tbody.innerHTML = layers
                .map((l, i) => {
                    const idx = l.index != null ? l.index : (l.rowIndex != null ? l.rowIndex : i);
                    const gantryAngle =
                        l.gantryAngleDeg ??
                        l.gantryAngle ??
                        l.gantryDeg ??
                        l.gantry ??
                        this.options.gantryAngleDeg ??
                        this.options.gantryAngle ??
                        this.options.gantryDeg ??
                        this.options.gantry ??
                        '';
                    const values = {
                        index: idx != null ? idx : '',
                        gantry: fmtAngle(gantryAngle),
                        energy: fmt(l.energyMeV, 2),
                        mu: fmt(l.mu, 4),
                        weight: fmtWeight(l.weightPercent),
                        spotCount: l.spotCount ?? '',
                        minSpot: fmt(l.minSpotJump, 4),
                        maxSpot: fmt(l.maxSpotJump, 4),
                        scanCount: l.scanCount ?? ''
                    };
                    const selected = this.options.selectable && Number(this.options.selectedIndex) === i;
                    const cells = columns.map((col) => {
                        const cls = col.key === 'index'
                            ? 'pel-col-index'
                            : col.key === 'gantry'
                                ? 'pel-col-gantry'
                                : col.key === 'spotCount'
                                    ? 'pel-num pel-spot'
                                    : 'pel-num';
                        return `<td class="${cls}" title="${this.escapeAttr(values[col.key])}">${this.escapeHtml(values[col.key])}</td>`;
                    }).join('');
                    return `<tr data-layer-index="${i}" class="${selected ? 'pel-row-selected' : ''}">${cells}</tr>`;
                })
                .join('');
            this.bindRows();
            if (wrap) wrap.scrollTop = scrollTop;
            this.scrollSelectedIntoView();
        }

        scrollSelectedIntoView() {
            if (!this.options.selectable) return;
            const wrap = this.container.querySelector('.proton-energy-layer-list-table-wrap');
            const row = this.container.querySelector('tbody tr.pel-row-selected');
            if (!wrap || !row) return;
            const wrapRect = wrap.getBoundingClientRect();
            const rowRect = row.getBoundingClientRect();
            if (rowRect.top < wrapRect.top) {
                wrap.scrollTop -= wrapRect.top - rowRect.top;
            } else if (rowRect.bottom > wrapRect.bottom) {
                wrap.scrollTop += rowRect.bottom - wrapRect.bottom;
            }
        }

        bindRows() {
            if (!this.options.selectable) return;
            const rows = this.container.querySelectorAll('tbody tr[data-layer-index]');
            rows.forEach((row) => {
                row.style.cursor = 'pointer';
                row.addEventListener('click', () => {
                    const index = Number(row.getAttribute('data-layer-index'));
                    this.options.selectedIndex = index;
                    this.renderRows();
                    if (typeof this.options.onLayerSelect === 'function') {
                        this.options.onLayerSelect(index, this.options.layers[index]);
                    }
                });
            });
        }

        escapeAttr(str) {
            return String(str ?? '')
                .replaceAll('&', '&amp;')
                .replaceAll('"', '&quot;')
                .replaceAll("'", '&#39;')
                .replaceAll('<', '&lt;')
                .replaceAll('>', '&gt;');
        }

        escapeHtml(str) {
            return String(str ?? '')
                .replaceAll('&', '&amp;')
                .replaceAll('<', '&lt;')
                .replaceAll('>', '&gt;');
        }
    }

    global.ProtonEnergyLayerListComponentPBS = ProtonEnergyLayerListComponentPBS;
})(typeof window !== 'undefined' ? window : undefined);
