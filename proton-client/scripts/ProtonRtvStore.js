/**
 * 质子 RTV 衍生状态。计划设计、计划优化、靶区勾画共用当前页内存。
 * 刷新后回到初始状态，不写入 sessionStorage。
 */
(function (global) {
    const STORAGE_KEY = 'mozi.proton.rtvStore';
    const MEMORY_KEY = '__moziProtonRtvStore';
    const EVENT_NAME = 'mozi:proton-rtv-store';

    const STATUS_LABEL = {
        latest: '最新',
        'need-update': '需要更新',
        manual: '手动覆盖'
    };

    function emptyState() {
        return { rtvs: {}, beamRtv: {} };
    }

    function normalizeStatus(status) {
        if (status === 'need-update' || status === 'manual' || status === 'latest') return status;
        return 'latest';
    }

    function normalize(raw) {
        const src = raw && typeof raw === 'object' ? raw : {};
        const rtvs = {};
        Object.keys(src.rtvs || {}).forEach((name) => {
            const item = src.rtvs[name] || {};
            rtvs[name] = {
                name: name,
                beamId: String(item.beamId || ''),
                beamName: String(item.beamName || ''),
                sourceRoi: String(item.sourceRoi || ''),
                beamIso: String(item.beamIso || ''),
                status: normalizeStatus(item.status),
                derived: item.derived !== false,
                scale: Number(item.scale) > 0 ? Number(item.scale) : 1
            };
        });
        const beamRtv = {};
        Object.keys(src.beamRtv || {}).forEach((beamId) => {
            beamRtv[String(beamId)] = String(src.beamRtv[beamId] || '自动生成');
        });
        return { rtvs: rtvs, beamRtv: beamRtv };
    }

    function hostWindow() {
        try {
            if (global.top && global.top !== global) return global.top;
        } catch (err) {
            /* ignore */
        }
        return global;
    }

    function clearLegacyStorage() {
        try {
            sessionStorage.removeItem(STORAGE_KEY);
        } catch (err) {
            /* ignore */
        }
        try {
            if (global.parent && global.parent !== global) {
                global.parent.sessionStorage.removeItem(STORAGE_KEY);
            }
        } catch (err) {
            /* ignore */
        }
    }

    function read() {
        clearLegacyStorage();
        try {
            const host = hostWindow();
            if (!host[MEMORY_KEY]) return emptyState();
            return normalize(host[MEMORY_KEY]);
        } catch (err) {
            return emptyState();
        }
    }

    function emit(state) {
        const event = new CustomEvent(EVENT_NAME, { detail: state });
        global.dispatchEvent(event);
        try {
            if (global.parent && global.parent !== global) {
                global.parent.dispatchEvent(event);
            }
        } catch (err) {
            /* ignore */
        }
        try {
            if (global.parent && global.parent.frames) {
                Array.from(global.parent.frames).forEach((frame) => {
                    try {
                        frame.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: state }));
                    } catch (err) {
                        /* ignore */
                    }
                });
            }
        } catch (err) {
            /* ignore */
        }
    }

    function write(next) {
        const state = normalize(next);
        clearLegacyStorage();
        try {
            hostWindow()[MEMORY_KEY] = state;
        } catch (err) {
            /* ignore */
        }
        emit(state);
        return state;
    }

    function get() {
        return read();
    }

    function getRtv(name) {
        return read().rtvs[name] || null;
    }

    function listRtvs() {
        return Object.values(read().rtvs);
    }

    function upsertGenerated(payload) {
        const state = read();
        const name = String(payload.name || '');
        if (!name) return state;
        const prev = state.rtvs[name];
        state.rtvs[name] = {
            name: name,
            beamId: String(payload.beamId || (prev && prev.beamId) || ''),
            beamName: String(payload.beamName || (prev && prev.beamName) || ''),
            sourceRoi: String(payload.sourceRoi || (prev && prev.sourceRoi) || ''),
            beamIso: payload.beamIso != null ? String(payload.beamIso) : String((prev && prev.beamIso) || ''),
            status: 'latest',
            derived: true,
            scale: Number(payload.scale) > 0 ? Number(payload.scale) : ((prev && prev.scale) || 1)
        };
        if (payload.beamId) {
            state.beamRtv[String(payload.beamId)] = name;
        }
        return write(state);
    }

    function markNeedUpdateByBeam(beamId) {
        const state = read();
        let changed = false;
        Object.keys(state.rtvs).forEach((name) => {
            const item = state.rtvs[name];
            if (!item.derived) return;
            if (String(item.beamId) !== String(beamId)) return;
            if (item.status === 'latest') {
                item.status = 'need-update';
                changed = true;
            }
        });
        return changed ? write(state) : state;
    }

    function markNeedUpdateBySource(sourceRoi) {
        const source = String(sourceRoi || '').trim();
        if (!source) return read();
        const state = read();
        let changed = false;
        Object.keys(state.rtvs).forEach((name) => {
            const item = state.rtvs[name];
            if (!item.derived || item.status !== 'latest') return;
            if (String(item.sourceRoi) !== source) return;
            item.status = 'need-update';
            changed = true;
        });
        return changed ? write(state) : state;
    }

    function markNeedUpdateByIso(isoName) {
        const iso = String(isoName || '').trim();
        if (!iso) return read();
        const aliases = new Set([iso]);
        if (iso === 'ISO') aliases.add('ISO1');
        if (iso === 'ISO1') aliases.add('ISO');
        const state = read();
        let changed = false;
        Object.keys(state.rtvs).forEach((name) => {
            const item = state.rtvs[name];
            if (!item.derived || item.status !== 'latest') return;
            const beamIso = String(item.beamIso || '');
            if (aliases.has(beamIso)) {
                item.status = 'need-update';
                changed = true;
            }
        });
        return changed ? write(state) : state;
    }

    function setBeamIso(beamId, isoName) {
        const state = read();
        let changed = false;
        Object.keys(state.rtvs).forEach((name) => {
            const item = state.rtvs[name];
            if (!item.derived || String(item.beamId) !== String(beamId)) return;
            item.beamIso = String(isoName || '');
            changed = true;
        });
        return changed ? write(state) : state;
    }

    function markManual(name) {
        const state = read();
        const item = state.rtvs[name];
        if (!item || !item.derived) return state;
        item.status = 'manual';
        return write(state);
    }

    function cancelDerived(name) {
        const state = read();
        const item = state.rtvs[name];
        if (!item) return state;
        item.derived = false;
        const beamId = String(item.beamId || '');
        if (beamId && state.beamRtv[beamId] === name) {
            state.beamRtv[beamId] = '自动生成';
        }
        return write(state);
    }

    function activeForBeam(beamId) {
        const id = String(beamId || '');
        if (!id) return null;
        return listRtvs().find((item) => item.derived && String(item.beamId) === id) || null;
    }

    function allocateName(preferred, takenNames, beamId) {
        const active = activeForBeam(beamId);
        if (active) return active.name;
        const taken = new Set((takenNames || []).map((item) => String(item).toLowerCase()));
        listRtvs().forEach((item) => taken.add(String(item.name).toLowerCase()));
        const base = String(preferred || 'RTV1');
        if (!taken.has(base.toLowerCase())) return base;
        for (let i = 1; i < 100; i += 1) {
            const candidate = `${base}（${i}）`;
            if (!taken.has(candidate.toLowerCase())) return candidate;
        }
        return `${base}（100）`;
    }

    function setBeamRtv(beamId, rtvName) {
        const state = read();
        state.beamRtv[String(beamId)] = String(rtvName || '自动生成');
        return write(state);
    }

    function applyToRoi(roiComponent, options) {
        if (!roiComponent || typeof roiComponent.upsertTargetRoi !== 'function') return;
        const select = Boolean(options && options.select);
        listRtvs().forEach((rtv) => {
            roiComponent.upsertTargetRoi(rtv.name, {
                type: 'PTV',
                color: '#ff4d4f',
                select: select,
                derived: rtv.derived
                    ? {
                        status: rtv.status,
                        sourceRoi: rtv.sourceRoi,
                        beamName: rtv.beamName,
                        kind: 'rtv'
                    }
                    : null
            });
        });
    }

    function subscribe(handler) {
        if (typeof handler !== 'function') return function () {};
        const onCustom = function (event) {
            handler(normalize(event.detail || read()));
        };
        global.addEventListener(EVENT_NAME, onCustom);
        return function () {
            global.removeEventListener(EVENT_NAME, onCustom);
        };
    }

    global.ProtonRtvStore = {
        STORAGE_KEY: STORAGE_KEY,
        EVENT_NAME: EVENT_NAME,
        STATUS_LABEL: STATUS_LABEL,
        get: get,
        getRtv: getRtv,
        listRtvs: listRtvs,
        upsertGenerated: upsertGenerated,
        markNeedUpdateByBeam: markNeedUpdateByBeam,
        markNeedUpdateBySource: markNeedUpdateBySource,
        markNeedUpdateByIso: markNeedUpdateByIso,
        applyToRoi: applyToRoi,
        setBeamIso: setBeamIso,
        markManual: markManual,
        cancelDerived: cancelDerived,
        activeForBeam: activeForBeam,
        allocateName: allocateName,
        setBeamRtv: setBeamRtv,
        subscribe: subscribe
    };
})(window);
