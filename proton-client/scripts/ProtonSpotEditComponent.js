/**
 * 质子-束斑编辑弹窗
 * 复用 ROI、等剂量线、2D 阅片框、BEV、能量层组件。
 */
class ProtonSpotEditComponent {
    constructor(options = {}) {
        this.options = {
            mountContainer: document.body,
            initialState: null,
            onConfirm: null,
            onCancel: null,
            minMu: 2,
            maxMu: 100,
            ...options
        };
        this.modalEl = null;
        this.state = this.cloneState(this.options.initialState || this.createDemoState());
        this.baselineMuTotal = this.totalMu(this.state);
        this.selectedBeamId = this.state.beams[0].id;
        this.selectedLayerIndex = 6;
        this.sidebarTab = 'beam';
        this.editTool = 'brush';
        this.brushCm = 1.8;
        this.selectedSpotIds = [];
        this.doseScale = 1;
        this.doseBaselineKey = '';
        this.doseRefreshing = false;
        this.minMu = Number(this.options.minMu);
        this.maxMu = Number(this.options.maxMu);
        this.roiComponent = null;
        this.doseComponent = null;
        this.axialComponent = null;
        this.bevComponent = null;
        this.energyLayerComponent = null;
        this.ensureStyles();
    }

    cloneState(state) {
        return JSON.parse(JSON.stringify(state));
    }

    createDemoState() {
        const beams = [
            { id: 'beam-1', name: 'Beam 1', gantry: 270.0, couch: 0.0, iso: 'ISO1', visible: true },
            { id: 'beam-2', name: 'Beam 2', gantry: 90.0, couch: 0.0, iso: 'ISO1', visible: true }
        ];
        const layersByBeam = {};
        const spotsByBeam = {};
        beams.forEach((beam, beamIndex) => {
            layersByBeam[beam.id] = this.buildDemoLayers(beamIndex);
            spotsByBeam[beam.id] = {};
            layersByBeam[beam.id].forEach((layer) => {
                spotsByBeam[beam.id][layer.index] = this.buildGridSpots(layer.index, beamIndex);
                this.syncLayerFromSpots(layer, spotsByBeam[beam.id][layer.index]);
            });
            this.syncLayerWeights(layersByBeam[beam.id]);
        });
        return { beams, layersByBeam, spotsByBeam };
    }

    buildDemoLayers(beamIndex) {
        const seed = [
            { index: 0, energyMeV: 174.42, mu: 7.6302, weightPercent: 0.02, spotCount: 1, minSpotJump: 7.6302, maxSpotJump: 7.6302 },
            { index: 1, energyMeV: 171.95, mu: 15.9167, weightPercent: 0.04, spotCount: 2, minSpotJump: 7.8096, maxSpotJump: 8.1071 },
            { index: 2, energyMeV: 169.43, mu: 15.6492, weightPercent: 0.04, spotCount: 2, minSpotJump: 7.7730, maxSpotJump: 7.8762 },
            { index: 3, energyMeV: 166.92, mu: 40.4931, weightPercent: 0.11, spotCount: 4, minSpotJump: 6.9754, maxSpotJump: 15.8094 },
            { index: 4, energyMeV: 164.39, mu: 57.9033, weightPercent: 0.16, spotCount: 7, minSpotJump: 6.0177, maxSpotJump: 10.6621 },
            { index: 5, energyMeV: 161.82, mu: 69.4574, weightPercent: 0.20, spotCount: 8, minSpotJump: 4.4249, maxSpotJump: 13.3646 },
            { index: 6, energyMeV: 159.22, mu: 129.3881, weightPercent: 0.37, spotCount: 14, minSpotJump: 5.9624, maxSpotJump: 16.2839 },
            { index: 7, energyMeV: 156.59, mu: 211.5749, weightPercent: 0.60, spotCount: 18, minSpotJump: 5.1874, maxSpotJump: 35.8997 }
        ];
        const layers = seed.map((row) => ({ ...row, scanCount: 1 }));
        let lastEnergy = 156.59;
        for (let i = 8; i < 35; i++) {
            lastEnergy = Number((lastEnergy - 2.18).toFixed(2));
            layers.push({
                index: i,
                energyMeV: lastEnergy,
                mu: Number((180 - i * 3.2 - beamIndex * 4).toFixed(4)),
                weightPercent: Number((0.6 + i * 0.08).toFixed(2)),
                spotCount: 12 + (i % 6),
                minSpotJump: 3.2,
                maxSpotJump: 18.4,
                scanCount: 1
            });
        }
        return layers;
    }

    buildGridSpots(layerIndex, beamIndex) {
        const spots = [];
        const spacing = 16;
        const rx = 68 + (layerIndex % 4) * 2;
        const ry = 50;
        let n = 0;
        for (let y = -ry; y <= ry; y += spacing) {
            for (let x = -rx; x <= rx; x += spacing) {
                const nx = x / rx;
                const ny = y / ry;
                if (nx * nx + ny * ny > 1) continue;
                const edge = nx * nx + ny * ny > 0.72;
                const mu = edge && ((n + beamIndex) % 3 === 0)
                    ? 0
                    : Number((6.5 + ((n + layerIndex) % 8) * 1.35).toFixed(2));
                spots.push({ id: `${beamIndex}-${layerIndex}-${n}`, x, y, mu });
                n += 1;
            }
        }
        return spots;
    }

    currentBeam() {
        return this.state.beams.find((beam) => beam.id === this.selectedBeamId) || this.state.beams[0];
    }

    currentLayers() {
        return this.state.layersByBeam[this.selectedBeamId] || [];
    }

    currentLayer() {
        return this.currentLayers()[this.selectedLayerIndex] || this.currentLayers()[0];
    }

    currentSpots() {
        const layer = this.currentLayer();
        if (!layer) return [];
        return this.state.spotsByBeam[this.selectedBeamId][layer.index] || [];
    }

    syncLayerFromSpots(layer, spots) {
        const live = spots.filter((spot) => spot.mu > 0);
        layer.spotCount = live.length;
        layer.mu = Number(live.reduce((sum, spot) => sum + spot.mu, 0).toFixed(4));
        layer.minSpotJump = live.length ? Number(Math.min(...live.map((spot) => spot.mu)).toFixed(4)) : 0;
        layer.maxSpotJump = live.length ? Number(Math.max(...live.map((spot) => spot.mu)).toFixed(4)) : 0;
    }

    syncLayerWeights(layers) {
        const totalMu = layers.reduce((sum, layer) => sum + (Number(layer.mu) || 0), 0);
        layers.forEach((layer) => {
            layer.weightPercent = totalMu > 0 ? Number((((Number(layer.mu) || 0) / totalMu) * 100).toFixed(2)) : 0;
        });
    }

    layerSummary(layers) {
        const liveLayers = layers.filter((layer) => (Number(layer.spotCount) || 0) > 0);
        const mins = liveLayers.map((layer) => Number(layer.minSpotJump)).filter((value) => Number.isFinite(value));
        const maxs = liveLayers.map((layer) => Number(layer.maxSpotJump)).filter((value) => Number.isFinite(value));
        return {
            energyLayerTotal: layers.length,
            spotCountTotal: layers.reduce((sum, layer) => sum + (Number(layer.spotCount) || 0), 0),
            minSpotMu: mins.length ? Math.min(...mins).toFixed(4) : '0.0000',
            maxSpotMu: maxs.length ? Math.max(...maxs).toFixed(4) : '0.0000'
        };
    }

    syncDisplayedLayerParams() {
        this.state.beams.forEach((beam) => {
            const layers = this.state.layersByBeam[beam.id] || [];
            const spotsByLayer = this.state.spotsByBeam[beam.id] || {};
            layers.forEach((layer) => {
                this.syncLayerFromSpots(layer, spotsByLayer[layer.index] || []);
            });
            this.syncLayerWeights(layers);
        });
    }

    removeZeroMuLayers() {
        this.state.beams.forEach((beam) => {
            const layers = this.state.layersByBeam[beam.id] || [];
            const spotsByLayer = this.state.spotsByBeam[beam.id] || {};
            this.state.layersByBeam[beam.id] = layers.filter((layer) => {
                const spots = spotsByLayer[layer.index] || [];
                const keep = spots.some((spot) => spot.mu > 0);
                if (!keep) delete spotsByLayer[layer.index];
                return keep;
            });
        });
    }

    syncBevEnergyLayers() {
        if (!this.bevComponent) return;
        const layers = this.currentLayers();
        this.bevComponent.setEnergyLayers(layers.map((layer) => ({
            energy: layer.energyMeV,
            energyMeV: layer.energyMeV
        })));
        if (layers.length) this.bevComponent.setEnergyLayer(this.selectedLayerIndex);
    }

    totalMu(state) {
        return state.beams.reduce((sum, beam) => {
            const layers = state.layersByBeam[beam.id] || [];
            return sum + layers.reduce((layerSum, layer) => layerSum + (Number(layer.mu) || 0), 0);
        }, 0);
    }

    ensureStyles() {
        if (document.getElementById('proton-spot-edit-styles')) return;
        const style = document.createElement('style');
        style.id = 'proton-spot-edit-styles';
        style.textContent = `
            .pse-mask{position:absolute;inset:0;z-index:10070;background:rgba(0,0,0,.68);display:flex;align-items:center;justify-content:center;font-family:'Microsoft YaHei','PingFang SC',sans-serif;color:#ddd;font-size:13px;}
            .pse-mask.pse-fixed{position:fixed;}
            .pse-dialog{width:min(1280px,calc(100vw - 32px));height:min(760px,calc(100vh - 32px));background:#1f1f1f;border:1px solid #3f3f3f;border-radius:6px;box-shadow:0 12px 28px rgba(0,0,0,.45);display:flex;flex-direction:column;overflow:hidden;}
            .pse-header{height:40px;display:flex;align-items:center;justify-content:space-between;padding:0 12px 0 14px;background:#262626;border-bottom:1px solid #383838;}
            .pse-header h3{margin:0;font-size:16px;color:#f0f0f0;font-weight:500;}
            .pse-close{border:none;background:transparent;color:#a8a8a8;width:28px;height:28px;border-radius:4px;cursor:pointer;}
            .pse-toolbar{height:38px;display:flex;align-items:center;gap:10px;padding:0 12px;background:#232323;border-bottom:1px solid #333;font-size:12px;flex:none;}
            .pse-toolbar .pse-beam-name{color:#f0f0f0;}
            .pse-toolbar .pse-muted{color:#aaa;}
            .pse-split{width:1px;height:16px;background:#444;}
            .pse-btn{padding:4px 10px;border:1px solid #666;border-radius:3px;background:transparent;color:#ddd;cursor:pointer;font-size:12px;font-family:inherit;}
            .pse-btn.active{background:#249BD9;border-color:#249BD9;color:#fff;}
            .pse-btn.primary{border-color:#249BD9;color:#7ec8ff;}
            .pse-btn:disabled{opacity:.45;cursor:not-allowed;}
            .pse-mu{width:64px;height:24px;padding:0 8px;border:1px solid #249BD9;background:#111;border-radius:3px;color:#fff;}
            .pse-brush{width:88px;}
            .pse-body{flex:1;display:flex;min-height:0;}
            .pse-tabs{width:36px;flex:none;background:#252525;border-right:1px solid #404040;display:flex;flex-direction:column;padding:6px 0;gap:2px;}
            .pse-tab{writing-mode:vertical-rl;text-orientation:upright;letter-spacing:2px;font-size:12px;color:#888;padding:12px 0;text-align:center;cursor:pointer;border:none;background:transparent;}
            .pse-tab.active{color:#249BD9;background:#2a2a2a;border-left:3px solid #249BD9;}
            .pse-side{width:280px;flex:none;background:#2a2a2a;border-right:1px solid #404040;overflow:auto;}
            .pse-side-panel{display:none;height:100%;}
            .pse-side-panel.active{display:block;}
            .pse-beam-item{display:flex;align-items:flex-start;gap:8px;padding:8px 10px;color:#ddd;cursor:pointer;}
            .pse-beam-item.active{background:#1d3344;color:#fff;}
            .pse-beam-item .mozi-ui-icon{margin-top:2px;}
            .pse-beam-meta{min-width:0;}
            .pse-beam-title{color:#f0f0f0;}
            .pse-beam-sub{margin-top:3px;color:#9a9a9a;font-size:11px;line-height:1.4;}
            .pse-main{flex:1;display:flex;flex-direction:column;min-width:0;}
            .pse-views{flex:1;display:flex;min-height:0;}
            .pse-view{flex:1;min-width:0;position:relative;background:#000;}
            .pse-view + .pse-view{border-left:1px solid #333;}
            .pse-layers{height:188px;border-top:1px solid #333;flex:none;}
            .pse-hint{height:32px;display:flex;align-items:center;padding:0 14px;background:#232323;border-top:1px solid #333;font-size:12px;color:#8f8f8f;}
            .pse-footer{height:52px;display:flex;align-items:center;justify-content:flex-end;gap:10px;padding:0 14px;background:#262626;border-top:1px solid #383838;}
            .pse-footer .pse-btn{min-width:88px;height:32px;}
            .pse-footer .pse-btn.ok{background:#249BD9;border-color:#249BD9;color:#fff;}
            .pse-submask{position:absolute;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:10080;}
            .pse-subdialog{width:500px;background:#1f1f1f;border:1px solid #3f3f3f;border-radius:6px;box-shadow:0 12px 28px rgba(0,0,0,.45);display:flex;flex-direction:column;overflow:hidden;}
            .pse-subdialog-header{height:44px;display:flex;align-items:center;justify-content:space-between;padding:0 12px 0 14px;background:#262626;border-bottom:1px solid #383838;}
            .pse-subdialog-header h3{margin:0;font-size:16px;color:#f0f0f0;font-weight:500;}
            .pse-subdialog-body{padding:16px 16px 12px;background:#232323;}
            .pse-subdialog-footer{height:56px;display:flex;align-items:center;justify-content:flex-end;gap:10px;padding:0 14px;background:#262626;border-top:1px solid #383838;}
            .pse-subdialog-footer .pse-modal-btn{min-width:92px;height:34px;border-radius:4px;border:1px solid #8a8a8a;background:transparent;color:#eaeaea;cursor:pointer;font-family:inherit;font-size:13px;}
            .pse-subdialog-footer .pse-modal-btn:hover{background:rgba(255,255,255,.06);}
            .pse-subdialog-footer .pse-modal-btn.primary{border-color:#249BD9;background:#249BD9;color:#fff;}
            .pse-subdialog-footer .pse-modal-btn.primary:hover{background:#33addf;}
            .pse-subrow{display:flex;align-items:center;gap:8px;margin-top:12px;color:#ccc;}
            .pse-subrow:first-child{margin-top:0;}
            .pse-sublabel{width:72px;flex:none;color:#c8c8c8;}
            .pse-seg{display:flex;gap:6px;flex-wrap:wrap;flex:1;}
            .pse-seg .pse-btn{height:30px;padding:0 10px;}
            .pse-subdialog select,.pse-subdialog input[type="number"]{height:30px;border:1px solid #3a3a3a;background:#101010;color:#f0f0f0;border-radius:3px;padding:0 8px;outline:none;font:inherit;}
            .pse-subdialog select{min-width:210px;appearance:none;background-image:linear-gradient(45deg,transparent 50%,#bdbdbd 50%),linear-gradient(135deg,#bdbdbd 50%,transparent 50%);background-position:calc(100% - 14px) 12px,calc(100% - 8px) 12px;background-size:6px 6px,6px 6px;background-repeat:no-repeat;background-color:#101010;padding-right:26px;}
            .pse-subdialog input[type="number"]{width:88px;}
            .pse-subdialog select:focus,.pse-subdialog input[type="number"]:focus{border-color:#249BD9;}
            .pse-sub-unit{min-width:28px;color:#c8c8c8;}
            .pse-submeta{margin-top:12px;color:#9a9a9a;font-size:12px;line-height:1.6;}
            .pse-subhint{color:#c8c8c8;margin-bottom:6px;min-height:38px;}
        `;
        document.head.appendChild(style);
    }

    show() {
        if (this.modalEl) return;
        const mount = this.options.mountContainer || document.body;
        if (mount !== document.body) {
            const pos = window.getComputedStyle(mount).position;
            if (pos === 'static') mount.style.position = 'relative';
        }
        this.modalEl = document.createElement('div');
        this.modalEl.className = 'pse-mask' + (mount === document.body ? ' pse-fixed' : '');
        this.modalEl.innerHTML = this.renderShell();
        mount.appendChild(this.modalEl);
        this.bindShell();
        this.mountSidebar();
        this.mountViews();
        this.refreshSelectionUi();
        this.doseBaselineKey = this.doseStateKey();
        this.doseRefreshing = false;
        this.syncRefreshDoseButton();
    }

    renderShell() {
        return `
            <div class="pse-dialog" role="dialog" aria-modal="true">
                <div class="pse-header">
                    <h3>束斑编辑</h3>
                    <button type="button" class="pse-close" data-role="close" aria-label="关闭">×</button>
                </div>
                <div class="pse-toolbar">
                    <button type="button" class="pse-btn" data-role="tool-point">点选</button>
                    <button type="button" class="pse-btn active" data-role="tool-brush">刷选</button>
                    <span class="pse-muted">笔刷直径 <span data-role="brush-label">1.8</span> cm</span>
                    <input class="pse-brush" data-role="brush" type="range" min="0.6" max="4" step="0.1" value="1.8" title="笔刷直径">
                    <span class="pse-muted" data-role="selected-count">已选 0 个点</span>
                    <span class="pse-muted">MU</span>
                    <input class="pse-mu" data-role="mu" type="number" min="0" max="${this.maxMu}" step="0.01" value="">
                    <button type="button" class="pse-btn" data-role="low-weight" style="margin-left:auto;">删除低权重束斑</button>
                    <button type="button" class="pse-btn primary" data-role="refresh-dose" disabled>刷新剂量</button>
                </div>
                <div class="pse-body">
                    <div class="pse-tabs">
                        <button type="button" class="pse-tab" data-tab="roi">ROI</button>
                        <button type="button" class="pse-tab" data-tab="dose">等剂量线</button>
                        <button type="button" class="pse-tab active" data-tab="beam">射束</button>
                    </div>
                    <div class="pse-side">
                        <div class="pse-side-panel" data-panel="roi" id="pseRoiHost"></div>
                        <div class="pse-side-panel" data-panel="dose" id="pseDoseHost"></div>
                        <div class="pse-side-panel active" data-panel="beam">
                            <div style="padding:8px 10px;border-bottom:1px solid #333;color:#bbb;">射束</div>
                            <div data-role="beam-list"></div>
                        </div>
                    </div>
                    <div class="pse-main">
                        <div class="pse-views">
                            <div class="pse-view" id="pseAxialHost"></div>
                            <div class="pse-view" id="pseBevHost"></div>
                        </div>
                        <div class="pse-layers" id="pseLayerHost"></div>
                    </div>
                </div>
                <div class="pse-hint">改完束斑后点「刷新剂量」，更新弹窗里的剂量和能量层参数，并去掉 MU 都为 0 的能量层。确认前主界面剂量不变。</div>
                <div class="pse-footer">
                    <button type="button" class="pse-btn" data-role="cancel">取消</button>
                    <button type="button" class="pse-btn ok" data-role="confirm">确认</button>
                </div>
            </div>
        `;
    }

    bindShell() {
        const root = this.modalEl;
        root.querySelector('[data-role="close"]').addEventListener('click', () => this.cancel());
        root.querySelector('[data-role="cancel"]').addEventListener('click', () => this.cancel());
        root.querySelector('[data-role="confirm"]').addEventListener('click', () => this.confirm());
        root.querySelector('[data-role="tool-point"]').addEventListener('click', () => this.setEditTool('point'));
        root.querySelector('[data-role="tool-brush"]').addEventListener('click', () => this.setEditTool('brush'));
        root.querySelector('[data-role="brush"]').addEventListener('input', (e) => {
            this.brushCm = Number(e.target.value);
            root.querySelector('[data-role="brush-label"]').textContent = this.brushCm.toFixed(1);
            this.syncBevEditState();
        });
        root.querySelector('[data-role="mu"]').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') this.applyMu();
        });
        root.querySelector('[data-role="mu"]').addEventListener('blur', () => this.applyMu());
        root.querySelector('[data-role="low-weight"]').addEventListener('click', () => this.openLowWeightDialog());
        root.querySelector('[data-role="refresh-dose"]').addEventListener('click', () => this.refreshDose());
        root.querySelectorAll('.pse-tab').forEach((tab) => {
            tab.addEventListener('click', () => this.switchSidebar(tab.dataset.tab));
        });
        this.renderBeamList();
    }

    renderBeamList() {
        const host = this.modalEl.querySelector('[data-role="beam-list"]');
        host.innerHTML = this.state.beams.map((beam) => `
            <div class="pse-beam-item${beam.id === this.selectedBeamId ? ' active' : ''}" data-beam-id="${beam.id}">
                <span class="mozi-ui-icon ${beam.visible ? 'mozi-ui-icon-eye' : 'mozi-ui-icon-eye-slash'}" data-role="beam-eye" title="${beam.visible ? '隐藏射束' : '显示射束'}"></span>
                <div class="pse-beam-meta">
                    <div class="pse-beam-title">${beam.name}</div>
                    <div class="pse-beam-sub">机架 ${beam.gantry.toFixed(1)}° · 治疗床 ${beam.couch.toFixed(1)}° · 等中心 ${beam.iso}</div>
                </div>
            </div>
        `).join('');
        host.querySelectorAll('.pse-beam-item').forEach((item) => {
            item.addEventListener('click', (e) => {
                const beam = this.state.beams.find((b) => b.id === item.dataset.beamId);
                if (e.target.closest('[data-role="beam-eye"]')) {
                    beam.visible = !beam.visible;
                    this.renderBeamList();
                    this.pushSpotsToBev();
                    return;
                }
                this.selectedBeamId = beam.id;
                this.selectedLayerIndex = Math.max(0, Math.min(this.selectedLayerIndex, this.currentLayers().length - 1));
                this.selectedSpotIds = [];
                this.renderBeamList();
                this.refreshEnergyLayers();
                if (this.bevComponent) {
                    this.bevComponent.setEnergyLayers(this.currentLayers().map((layer) => ({
                        energy: layer.energyMeV,
                        energyMeV: layer.energyMeV
                    })));
                    this.bevComponent.setEnergyLayer(this.selectedLayerIndex);
                }
                this.pushSpotsToBev();
                this.refreshSelectionUi();
            });
        });
    }

    switchSidebar(tab) {
        this.sidebarTab = tab;
        this.modalEl.querySelectorAll('.pse-tab').forEach((el) => el.classList.toggle('active', el.dataset.tab === tab));
        this.modalEl.querySelectorAll('.pse-side-panel').forEach((el) => el.classList.toggle('active', el.dataset.panel === tab));
    }

    mountSidebar() {
        if (typeof ROIComponent !== 'undefined') {
            this.roiComponent = new ROIComponent('pseRoiHost', { prefix: 'pse-', listOnly: true });
        }
        if (typeof DOSEComponent !== 'undefined') {
            this.doseComponent = new DOSEComponent('pseDoseHost', {
                prefix: 'pse-',
                visibilityOnly: true,
                onGlobalVisibilityToggle: (visible) => {
                    if (!this.axialComponent) return;
                    this.axialComponent.setAllDoseLevelVisibility(visible);
                },
                onLevelVisibilityToggle: (index, visible) => {
                    if (!this.axialComponent || !this.doseComponent) return;
                    const level = this.doseComponent.doseLevels[index];
                    if (!level) return;
                    this.axialComponent.setDoseLevelVisibility(level.percent, visible);
                }
            });
        }
        const roiHost = this.modalEl.querySelector('#pseRoiHost');
        roiHost.addEventListener('click', () => {
            requestAnimationFrame(() => this.syncRoiVisibilityToAxial());
        });
    }

    mountViews() {
        if (typeof CrossSectionView2DComponent !== 'undefined') {
            this.axialComponent = new CrossSectionView2DComponent('pseAxialHost', {
                enableToolbar: true,
                enableLayerControl: true,
                enableDoseLayer: true,
                showDoseLegend: true,
                contoursVisible: true,
                showMaximize: false
            });
            this.axialComponent.addContour('CTV1', this.ellipsePoints(256, 256, 78, 58), '#ff6b6b');
            this.axialComponent.addContour('PTV1', this.ellipsePoints(256, 256, 96, 72), '#e2c14b');
            this.axialComponent.loadDoseData(this.buildDoseImage(1));
        }
        if (typeof ProtonBeamEyeViewComponent !== 'undefined') {
            this.bevComponent = new ProtonBeamEyeViewComponent('pseBevHost', {
                showToolbar: true,
                showHeader: true,
                toolbarTitle: 'BEV',
                spotEditMode: true,
                showMaximize: false,
                displaySettings: { showBlock: false, showMLC: false },
                getBeamList: () => this.state.beams.map((beam, index) => ({
                    id: beam.id,
                    name: beam.name,
                    angle: beam.gantry,
                    color: index === 0 ? '#FF0000' : '#00FF00',
                    mlc: 'none'
                })),
                onSpotSelectionChange: (ids) => {
                    this.selectedSpotIds = ids;
                    this.refreshSelectionUi();
                }
            });
            setTimeout(() => {
                if (!this.bevComponent) return;
                this.bevComponent.resizeCanvas();
                this.bevComponent.setEnergyLayers(this.currentLayers().map((layer) => ({
                    energy: layer.energyMeV,
                    energyMeV: layer.energyMeV
                })));
                this.bevComponent.setEnergyLayer(this.selectedLayerIndex);
                this.pushSpotsToBev();
                this.syncBevEditState();
            }, 120);
        }
        this.refreshEnergyLayers(true);
    }

    ellipsePoints(cx, cy, rx, ry) {
        const points = [];
        for (let i = 0; i <= 64; i++) {
            const a = (i / 64) * Math.PI * 2;
            points.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
        }
        return points;
    }

    refreshEnergyLayers(create) {
        const layers = this.currentLayers();
        const summary = this.layerSummary(layers);
        if (create || !this.energyLayerComponent) {
            this.energyLayerComponent = new ProtonEnergyLayerListComponentPBS('pseLayerHost', {
                prefix: 'pse-',
                showBeamSelect: false,
                selectable: true,
                selectedIndex: this.selectedLayerIndex,
                columns: ['index', 'energy', 'mu', 'weight', 'spotCount', 'minSpot', 'maxSpot'],
                layers,
                summary,
                toolbarActionsHtml: '<button type="button" class="pel-toolbar-action" data-role="delete-layer">删除能量层</button>',
                onLayerSelect: (index) => {
                    this.selectedLayerIndex = index;
                    this.selectedSpotIds = [];
                    if (this.bevComponent) this.bevComponent.setEnergyLayer(index);
                    this.pushSpotsToBev();
                    this.refreshSelectionUi();
                }
            });
            this.modalEl.querySelector('[data-role="delete-layer"]').addEventListener('click', () => this.deleteCurrentLayer());
            return;
        }
        this.energyLayerComponent.setBeam({
            beamName: this.currentBeam().name,
            layers,
            summary
        });
        this.energyLayerComponent.setSelectedIndex(this.selectedLayerIndex);
    }

    pushSpotsToBev() {
        if (!this.bevComponent) return;
        const beam = this.currentBeam();
        const source = this.state.spotsByBeam[this.selectedBeamId] || {};
        const mapped = {};
        this.currentLayers().forEach((layer, index) => {
            mapped[index] = beam.visible ? (source[layer.index] || []) : [];
        });
        this.bevComponent.setBeamSpotsByLayer(mapped);
        this.bevComponent.selectBeam(beam.id);
    }

    syncRoiVisibilityToAxial() {
        if (!this.axialComponent || !this.modalEl) return;
        this.modalEl.querySelectorAll('#pseRoiHost .roi-item').forEach((item) => {
            const roiId = item.getAttribute('data-roi');
            const icon = item.querySelector('.roi-visibility');
            if (!roiId || !icon) return;
            this.axialComponent.setContourVisibility(roiId, icon.classList.contains('visible'));
        });
    }

    setEditTool(tool) {
        this.editTool = tool;
        this.modalEl.querySelector('[data-role="tool-point"]').classList.toggle('active', tool === 'point');
        this.modalEl.querySelector('[data-role="tool-brush"]').classList.toggle('active', tool === 'brush');
        this.syncBevEditState();
    }

    syncBevEditState() {
        if (!this.bevComponent) return;
        this.bevComponent.setSpotEditState({
            active: true,
            tool: this.editTool,
            brushDiameterCm: this.brushCm,
            selectedIds: this.selectedSpotIds
        });
    }

    refreshSelectionUi() {
        if (!this.modalEl) return;
        this.modalEl.querySelector('[data-role="selected-count"]').textContent = `已选 ${this.selectedSpotIds.length} 个点`;
        const selected = this.currentSpots().filter((spot) => this.selectedSpotIds.includes(spot.id));
        const muInput = this.modalEl.querySelector('[data-role="mu"]');
        if (!selected.length) {
            muInput.value = '';
            return;
        }
        const first = selected[0].mu;
        muInput.value = selected.every((spot) => spot.mu === first) ? first.toFixed(2) : '';
    }

    applyMu() {
        if (!this.selectedSpotIds.length) return;
        const raw = this.modalEl.querySelector('[data-role="mu"]').value;
        if (raw === '') return;
        let mu = Number(raw);
        if (!Number.isFinite(mu)) return;
        if (mu !== 0) mu = Math.min(this.maxMu, Math.max(this.minMu, mu));
        this.currentSpots().forEach((spot) => {
            if (this.selectedSpotIds.includes(spot.id)) spot.mu = Number(mu.toFixed(2));
        });
        this.pushSpotsToBev();
        this.syncBevEditState();
        this.refreshSelectionUi();
        this.syncRefreshDoseButton();
    }

    openLowWeightDialog() {
        const existing = this.modalEl.querySelector('.pse-submask');
        if (existing) existing.remove();
        const wrap = document.createElement('div');
        wrap.className = 'pse-submask';
        wrap.innerHTML = `
            <div class="pse-subdialog" role="dialog" aria-modal="true" aria-label="删除低权重束斑">
                <div class="pse-subdialog-header">
                    <h3>删除低权重束斑</h3>
                    <button type="button" class="pse-close" data-role="sub-close" aria-label="关闭">×</button>
                </div>
                <div class="pse-subdialog-body">
                    <div class="pse-subrow">
                        <span class="pse-sublabel">作用范围</span>
                        <div class="pse-seg" data-role="scope">
                            <button type="button" class="pse-btn" data-scope="layer">当前能量层</button>
                            <button type="button" class="pse-btn active" data-scope="beam">当前射束</button>
                            <button type="button" class="pse-btn" data-scope="all">全部射束</button>
                        </div>
                    </div>
                    <div class="pse-subrow">
                        <span class="pse-sublabel">删除低于</span>
                        <select data-role="mode">
                            <option value="absolute">绝对 MU</option>
                            <option value="beam">相对该射束最大权重 %</option>
                            <option value="layer">相对该能量层最大权重 %</option>
                        </select>
                        <input data-role="threshold" type="number" min="${this.minMu}" max="${this.maxMu}" step="0.01" value="${this.minMu.toFixed(2)}">
                        <span class="pse-sub-unit" data-role="threshold-unit">MU</span>
                    </div>
                    <div class="pse-submeta" data-role="low-weight-meta"></div>
                </div>
                <div class="pse-subdialog-footer">
                    <button type="button" class="pse-modal-btn" data-role="sub-cancel">取消</button>
                    <button type="button" class="pse-modal-btn primary" data-role="sub-ok">确定</button>
                </div>
            </div>
        `;
        this.modalEl.querySelector('.pse-dialog').appendChild(wrap);
        const refreshPreview = () => this.refreshLowWeightPreview(wrap);
        wrap.querySelectorAll('[data-scope]').forEach((btn) => {
            btn.addEventListener('click', () => {
                wrap.querySelectorAll('[data-scope]').forEach((el) => el.classList.toggle('active', el === btn));
                refreshPreview();
            });
        });
        wrap.querySelector('[data-role="mode"]').addEventListener('change', (e) => {
            const input = wrap.querySelector('[data-role="threshold"]');
            const unit = wrap.querySelector('[data-role="threshold-unit"]');
            const absolute = e.target.value === 'absolute';
            input.min = absolute ? String(this.minMu) : '0';
            input.max = absolute ? String(this.maxMu) : '100';
            input.value = absolute ? this.minMu.toFixed(2) : '10';
            unit.textContent = absolute ? 'MU' : '%';
            refreshPreview();
        });
        wrap.querySelector('[data-role="threshold"]').addEventListener('input', refreshPreview);
        wrap.querySelector('[data-role="threshold"]').addEventListener('blur', () => {
            const input = wrap.querySelector('[data-role="threshold"]');
            const mode = wrap.querySelector('[data-role="mode"]').value;
            if (mode === 'absolute') input.value = this.clampAbsoluteMu(input.value).toFixed(2);
            refreshPreview();
        });
        wrap.querySelector('[data-role="sub-close"]').addEventListener('click', () => this.closeLowWeightDialog(wrap));
        wrap.querySelector('[data-role="sub-cancel"]').addEventListener('click', () => this.closeLowWeightDialog(wrap));
        wrap.querySelector('[data-role="sub-ok"]').addEventListener('click', () => {
            const hits = this.collectLowWeightHits(this.readLowWeightForm(wrap));
            hits.forEach((hit) => {
                hit.spot.mu = 0;
            });
            this.closeLowWeightDialog(wrap);
            this.pushSpotsToBev();
            this.syncBevEditState();
            this.syncRefreshDoseButton();
        });
        refreshPreview();
    }

    readLowWeightForm(wrap) {
        const scopeBtn = wrap.querySelector('[data-scope].active');
        const mode = wrap.querySelector('[data-role="mode"]').value;
        let threshold = Number(wrap.querySelector('[data-role="threshold"]').value);
        if (mode === 'absolute') threshold = this.clampAbsoluteMu(threshold);
        return {
            scope: scopeBtn ? scopeBtn.dataset.scope : 'beam',
            mode,
            threshold
        };
    }

    clampAbsoluteMu(value) {
        const mu = Number(value);
        if (!Number.isFinite(mu)) return this.minMu;
        return Math.min(this.maxMu, Math.max(this.minMu, mu));
    }

    collectLowWeightHits({ scope, mode, threshold }) {
        if (!Number.isFinite(threshold) || threshold < 0) return [];
        const hits = [];
        const beams = scope === 'all' ? this.state.beams : [this.currentBeam()];
        beams.forEach((beam) => {
            const layers = this.state.layersByBeam[beam.id] || [];
            const beamSpots = this.state.spotsByBeam[beam.id] || {};
            const beamMax = this.maxLiveMu(layers.flatMap((layer) => beamSpots[layer.index] || []));
            layers.forEach((layer, layerIndex) => {
                if (scope === 'layer' && (beam.id !== this.selectedBeamId || layerIndex !== this.selectedLayerIndex)) return;
                const spots = beamSpots[layer.index] || [];
                const layerMax = this.maxLiveMu(spots);
                spots.forEach((spot) => {
                    if (!(spot.mu > 0)) return;
                    let limit = threshold;
                    if (mode === 'beam') limit = beamMax * threshold / 100;
                    if (mode === 'layer') limit = layerMax * threshold / 100;
                    if (spot.mu < limit) hits.push({ beamId: beam.id, layer, spot });
                });
            });
        });
        return hits;
    }

    maxLiveMu(spots) {
        const live = spots.filter((spot) => spot.mu > 0).map((spot) => spot.mu);
        return live.length ? Math.max(...live) : 0;
    }

    lowWeightHint(form) {
        const threshold = Number.isFinite(form.threshold) ? form.threshold : 0;
        const beam = this.currentBeam();
        const layer = this.currentLayer();
        if (form.mode === 'absolute') {
            return `删除 MU 低于 ${threshold.toFixed(2)} 的束斑。按填写的 MU 数值直接判断。`;
        }
        if (form.mode === 'beam') {
            if (form.scope === 'all') {
                return `以每条射束中最大束斑 MU 为 100%，删除低于该射束最大值 ${threshold}% 的束斑。`;
            }
            const layers = this.state.layersByBeam[beam.id] || [];
            const spots = layers.flatMap((item) => (this.state.spotsByBeam[beam.id] || {})[item.index] || []);
            const maxMu = this.maxLiveMu(spots);
            const limit = maxMu * threshold / 100;
            return `以 ${beam.name} 最大束斑 MU ${maxMu.toFixed(2)} 为 100%，删除低于 ${limit.toFixed(2)} MU（${threshold}%）的束斑。`;
        }
        if (form.scope === 'layer') {
            const maxMu = this.maxLiveMu(this.currentSpots());
            const limit = maxMu * threshold / 100;
            return `以当前能量层最大束斑 MU ${maxMu.toFixed(2)} 为 100%，删除低于 ${limit.toFixed(2)} MU（${threshold}%）的束斑。`;
        }
        return `以每个能量层中最大束斑 MU 为 100%，删除该层内低于该层最大值 ${threshold}% 的束斑。`;
    }

    refreshLowWeightPreview(wrap) {
        const form = this.readLowWeightForm(wrap);
        const hits = this.collectLowWeightHits(form);
        const beam = this.currentBeam();
        const layer = this.currentLayer();
        wrap.querySelector('[data-role="low-weight-meta"]').innerHTML = `
            <div class="pse-subhint">${this.lowWeightHint(form)}</div>
            当前 ${beam.name} · 能量层 ${layer ? layer.index : '-'} · ${layer ? layer.energyMeV.toFixed(2) : '-'} MeV<br>
            将删除 ${hits.length} 个点
        `;
        const previewIds = hits
            .filter((hit) => hit.beamId === this.selectedBeamId && hit.layer.index === (layer && layer.index))
            .map((hit) => hit.spot.id);
        if (this.bevComponent) this.bevComponent.setPreviewRemoveSpotIds(previewIds);
    }

    closeLowWeightDialog(wrap) {
        if (wrap) wrap.remove();
        if (this.bevComponent) this.bevComponent.setPreviewRemoveSpotIds([]);
    }

    deleteCurrentLayer() {
        const layers = this.currentLayers();
        if (layers.length <= 1) return;
        const layer = this.currentLayer();
        const run = () => {
            this.currentSpots().forEach((spot) => {
                spot.mu = 0;
            });
            this.selectedSpotIds = [];
            this.pushSpotsToBev();
            this.syncBevEditState();
            this.refreshSelectionUi();
            this.syncRefreshDoseButton();
        };
        if (typeof PromptSimpleConfirmCancelModalComponent !== 'undefined') {
            const modal = new PromptSimpleConfirmCancelModalComponent({
                mountContainer: this.modalEl,
                title: '删除能量层',
                message: `确定删除当前能量层 ${layer.index}（${layer.energyMeV.toFixed(2)} MeV）？`,
                onConfirm: run
            });
            modal.show();
            return;
        }
        run();
    }

    buildDoseImage(scale) {
        const size = 512;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const image = ctx.createImageData(size, size);
        for (let y = 0; y < size; y++) {
            for (let x = 0; x < size; x++) {
                const dx = (x - 256) / 120;
                const dy = (y - 256) / 90;
                const v = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy)) * 255 * scale;
                const i = (y * size + x) * 4;
                image.data[i] = v;
                image.data[i + 1] = v * 0.4;
                image.data[i + 2] = 40;
                image.data[i + 3] = v > 8 ? 180 : 0;
            }
        }
        return image;
    }

    doseStateKey(state = this.state) {
        const beams = {};
        state.beams.forEach((beam) => {
            const layers = state.layersByBeam[beam.id] || [];
            beams[beam.id] = layers.map((layer) => ({
                index: layer.index,
                spots: ((state.spotsByBeam[beam.id] || {})[layer.index] || []).map((spot) => [spot.id, spot.mu])
            }));
        });
        return JSON.stringify(beams);
    }

    isDoseDirty() {
        return this.doseStateKey() !== this.doseBaselineKey;
    }

    syncRefreshDoseButton() {
        if (!this.modalEl) return;
        const btn = this.modalEl.querySelector('[data-role="refresh-dose"]');
        if (!btn) return;
        btn.disabled = this.doseRefreshing || !this.isDoseDirty();
    }

    refreshDose() {
        if (this.doseRefreshing || !this.isDoseDirty()) return;
        this.doseRefreshing = true;
        this.syncRefreshDoseButton();
        const currentLayerIndex = this.currentLayer() ? this.currentLayer().index : null;
        const previousIndex = this.selectedLayerIndex;
        this.syncDisplayedLayerParams();
        this.removeZeroMuLayers();
        const layers = this.currentLayers();
        if (!layers.length) {
            this.selectedLayerIndex = 0;
        } else {
            const found = layers.findIndex((layer) => layer.index === currentLayerIndex);
            this.selectedLayerIndex = found >= 0 ? found : Math.min(previousIndex, layers.length - 1);
        }
        this.selectedSpotIds = [];
        const current = this.totalMu(this.state);
        this.doseScale = this.baselineMuTotal > 0 ? Math.max(0.35, current / this.baselineMuTotal) : 1;
        if (this.axialComponent) this.axialComponent.loadDoseData(this.buildDoseImage(this.doseScale));
        this.refreshEnergyLayers();
        this.syncBevEnergyLayers();
        this.pushSpotsToBev();
        this.syncBevEditState();
        this.refreshSelectionUi();
        this.doseBaselineKey = this.doseStateKey();
        this.doseRefreshing = false;
        this.syncRefreshDoseButton();
    }

    confirm() {
        const result = this.cloneState(this.state);
        this.hide();
        if (typeof this.options.onConfirm === 'function') this.options.onConfirm(result);
    }

    cancel() {
        this.hide();
        if (typeof this.options.onCancel === 'function') this.options.onCancel();
    }

    hide() {
        if (!this.modalEl) return;
        this.modalEl.remove();
        this.modalEl = null;
        this.roiComponent = null;
        this.doseComponent = null;
        this.axialComponent = null;
        this.bevComponent = null;
        this.energyLayerComponent = null;
    }
}

if (typeof window !== 'undefined') {
    window.ProtonSpotEditComponent = ProtonSpotEditComponent;
}
