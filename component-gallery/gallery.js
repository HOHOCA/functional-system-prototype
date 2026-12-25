// 组件展示页面主逻辑 - 树状结构版本
class ComponentGallery {
    constructor() {
        this.componentsConfig = COMPONENTS_CONFIG;
        this.projects = PROJECTS;
        this.currentComponent = null;
        this.searchKeyword = '';
        this.componentInstances = new Map();
        this.scriptPromises = new Map(); // 缓存脚本加载，避免重复加载
        this.storageKeyLastSelection = 'component-gallery:last-selection';
        // 默认展开所有项目分类
        this.expandedProjects = new Set(Object.keys(this.componentsConfig));
        this.init();
    }
    
    init() {
        this.renderComponentTree();
        this.bindEvents();
        
        // 刷新时优先恢复“上一次打开的组件”；若已被删/找不到，则默认打开第一个
        if (!this.restoreLastSelection()) {
            this.openFirstComponent();
        }
    }

    // 尝试恢复上一次选中组件（成功返回 true）
    restoreLastSelection() {
        let saved = null;
        try {
            const raw = window.localStorage ? window.localStorage.getItem(this.storageKeyLastSelection) : null;
            if (!raw) return false;
            saved = JSON.parse(raw);
        } catch (_) {
            return false;
        }

        const componentId = saved?.componentId;
        const projectKey = saved?.projectKey;
        if (!componentId) return false;

        // 只有当该组件当前仍存在时才恢复
        const found = this.findComponent(componentId, projectKey);
        if (!found) return false;
        this.selectComponent(found.component.id, found.projectKey);
        return true;
    }

    // 打开第一个组件（按配置顺序）
    openFirstComponent() {
        for (const projectKey of Object.keys(this.componentsConfig)) {
            const list = this.componentsConfig[projectKey] || [];
            if (list.length > 0) {
                this.selectComponent(list[0].id, projectKey);
                return true;
            }
        }
        return false;
    }

    // 查找组件（支持传入 projectKey 作为提示）
    findComponent(componentId, projectKey) {
        if (!componentId) return null;

        if (projectKey && this.componentsConfig[projectKey]) {
            const component = this.componentsConfig[projectKey].find(c => c.id === componentId);
            if (component) return { component, projectKey };
        }

        for (const key of Object.keys(this.componentsConfig)) {
            const component = (this.componentsConfig[key] || []).find(c => c.id === componentId);
            if (component) return { component, projectKey: key };
        }

        return null;
    }
    
    // 渲染组件树
    renderComponentTree() {
        const treeContainer = document.getElementById('componentTree');
        if (!treeContainer) return;
        
        let html = '';
        
        Object.keys(this.componentsConfig).forEach(projectKey => {
            const project = this.projects[projectKey];
            const components = this.getFilteredComponents(projectKey);
            
            if (components.length === 0 && this.searchKeyword) {
                return; // 搜索时跳过空项目
            }
            
            const isExpanded = this.expandedProjects.has(projectKey);
            html += `
                <div class="tree-project ${isExpanded ? 'expanded' : ''}" data-project="${projectKey}">
                    <div class="tree-project-header">
                        <i class="fas fa-chevron-right tree-project-icon"></i>
                        <div class="tree-project-label">
                            <i class="${project.icon}" style="color: ${project.color}"></i>
                            <span>${project.name}</span>
                        </div>
                        <span class="tree-project-count">${components.length}</span>
                    </div>
                    <div class="tree-component-list">
                        ${components.map(component => `
                            <div class="tree-component-item" data-component-id="${component.id}" data-project="${projectKey}">
                                <i class="fas fa-cube tree-component-item-icon"></i>
                                <div>
                                    <div class="tree-component-item-name">${component.displayName}</div>
                                    ${component.description ? `<div class="tree-component-item-desc">${component.description}</div>` : ''}
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        });
        
        if (!html && this.searchKeyword) {
            html = `
                <div style="padding: 20px; text-align: center; color: #6b7280;">
                    <i class="fas fa-inbox" style="font-size: 32px; margin-bottom: 8px; opacity: 0.5;"></i>
                    <p>没有找到匹配的组件</p>
                </div>
            `;
        }
        
        treeContainer.innerHTML = html;
    }
    
    // 获取过滤后的组件列表
    getFilteredComponents(projectKey) {
        let components = this.componentsConfig[projectKey] || [];
        
        // 按搜索关键词过滤
        if (this.searchKeyword) {
            const keyword = this.searchKeyword.toLowerCase();
            components = components.filter(c => 
                c.displayName.toLowerCase().includes(keyword) ||
                c.name.toLowerCase().includes(keyword) ||
                (c.description && c.description.toLowerCase().includes(keyword))
            );
        }
        
        return components;
    }
    
    // 切换项目展开/折叠
    toggleProject(projectKey) {
        if (this.expandedProjects.has(projectKey)) {
            this.expandedProjects.delete(projectKey);
        } else {
            this.expandedProjects.add(projectKey);
        }
        this.renderComponentTree();
    }
    
    // 选择组件
    selectComponent(componentId, projectKey) {
        const found = this.findComponent(componentId, projectKey);
        if (!found) return;
        const component = found.component;
        const foundProject = found.projectKey;
        
        this.currentComponent = component;
        this.currentProject = foundProject;

        // 记录“上一次打开的组件”，用于刷新恢复
        try {
            if (window.localStorage) {
                window.localStorage.setItem(
                    this.storageKeyLastSelection,
                    JSON.stringify({ componentId: component.id, projectKey: foundProject })
                );
            }
        } catch (_) {
            // ignore
        }
        
        // 确保所属项目是展开的
        if (!this.expandedProjects.has(foundProject)) {
            this.expandedProjects.add(foundProject);
            this.renderComponentTree();
        }
        
        // 更新选中状态
        document.querySelectorAll('.tree-component-item').forEach(item => {
            item.classList.toggle('active', 
                item.dataset.componentId === componentId && 
                item.dataset.project === foundProject
            );
        });

        // 让左侧滚动容器滚动到选中项（刷新恢复/手动点击都生效）
        this.scrollTreeToComponent(componentId, foundProject);
        
        // 渲染组件详情
        this.renderComponentDetail(component, foundProject);
    }

    // 左侧树：滚动到指定组件项
    scrollTreeToComponent(componentId, projectKey) {
        const treeContainer = document.getElementById('componentTree');
        if (!treeContainer) return;

        const escapeAttr = (v) => {
            const str = String(v ?? '');
            if (window.CSS && typeof window.CSS.escape === 'function') return window.CSS.escape(str);
            // 简易兜底：用于 attribute selector，覆盖常见引号/反斜杠场景
            return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
        };

        const selector = `.tree-component-item[data-component-id="${escapeAttr(componentId)}"][data-project="${escapeAttr(projectKey)}"]`;

        // 等待 DOM 更新 & 布局完成，避免刚 render 后取不到/计算不准
        requestAnimationFrame(() => {
            const item = treeContainer.querySelector(selector) || treeContainer.querySelector('.tree-component-item.active');
            if (!item) return;

            try {
                item.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'auto' });
            } catch (_) {
                // 兜底：旧浏览器不支持 options 时退化调用
                try {
                    item.scrollIntoView(true);
                } catch (_) {
                    // ignore
                }
            }
        });
    }
    
    // 渲染组件详情
    renderComponentDetail(component, projectKey) {
        const detailContainer = document.getElementById('componentDetail');
        if (!detailContainer) return;
        
        const project = this.projects[projectKey];
        detailContainer.innerHTML = `
            <div class="detail-content">
                <!-- 头部信息 -->
                <div class="detail-header">
                    <h1 class="detail-title">${component.displayName}</h1>
                    <p class="detail-subtitle">${component.description || ''}</p><div class="detail-meta">
                        <div class="detail-meta-item">
                            <i class="${project.icon}" style="color: ${project.color}"></i>
                            <span>项目：</span>
                            <strong>${project.name}</strong>
                        </div>
                        <div class="detail-meta-item">
                            <i class="fas fa-code"></i>
                            <span>类名：</span>
                            <strong>${component.className}</strong>
                        </div>
                        ${component.dependencies ? `
                        <div class="detail-meta-item">
                            <i class="fas fa-puzzle-piece"></i>
                            <span>依赖：</span>
                            <strong>${component.dependencies.join(', ')}</strong>
                        </div>
                        ` : ''}
                    </div>
                </div>
                
                <!-- 组件预览 -->
                <div class="detail-preview">
                    <div class="detail-preview-header">
                        <h2 class="detail-preview-title">实时预览</h2>
                        <div class="detail-preview-actions">
                            <button class="preview-action-btn" onclick="gallery.refreshPreview()">
                                <i class="fas fa-sync-alt"></i>
                                <span>刷新</span>
                            </button>
                            <button class="preview-action-btn" onclick="gallery.toggleFullscreen()">
                                <i class="fas fa-expand"></i>
                                <span>全屏</span>
                            </button>
                        </div>
                    </div><div class="detail-preview-container" id="componentPreview">
                        <!-- 组件实例将在这里渲染 -->
                    </div>
                </div>
                
                <!-- 组件信息 -->
                <div class="detail-info">
                    <div class="info-section">
                        <h3 class="info-section-title">
                            <i class="fas fa-info-circle"></i>
                            组件信息
                        </h3>
                        <div class="info-section-content">
                            <ul class="info-list">
                                <li>文件路径：${component.filePath}</li>
                                <li>类名：${component.className}</li>
                                <li>所属项目：${project.name}</li>
                                ${component.dependencies ? `<li>依赖：${component.dependencies.join(', ')}</li>` : ''}
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // 延迟加载组件实例
        setTimeout(() => this.loadComponentInstance(component), 100);
    }
    
    // 加载组件实例
    async loadComponentInstance(component) {
        const previewContainer = document.getElementById('componentPreview');
        if (!previewContainer) return;
        
        // 根据组件配置添加布局类
        if (component.layout === 'sidebar') {
            previewContainer.classList.add('sidebar-layout');
        } else {
            previewContainer.classList.remove('sidebar-layout');
        }
        
        // 清理之前的实例
        if (this.componentInstances.has(component.id)) {
            const oldInstance = this.componentInstances.get(component.id);
            if (oldInstance && typeof oldInstance.destroy === 'function') {
                oldInstance.destroy();
            }
            this.componentInstances.delete(component.id);
        }
        
        // 清空容器
        previewContainer.innerHTML = '';
        
        // 创建组件容器
        const componentContainer = document.createElement('div');
        componentContainer.id = `preview-${component.id}`;
        componentContainer.style.width = '100%';
        componentContainer.style.height = '100%';
        componentContainer.style.minHeight = '400px';
        previewContainer.appendChild(componentContainer);

        // 如果有独立文件路径，先按需加载
        // 说明：组件库预览需要快速迭代脚本。这里不依赖 query 版本号，
        // 每次预览都会移除旧脚本并重新加载，确保拿到最新代码。
        try {
            // 依赖先于目标组件加载，避免 extends 时基类未定义
            if (
                (component.className === 'FourDCTRobustnessEvaluationDVHComponent' ||
                    component.className === 'LETdVHComponent' ||
                    component.className === 'SinglePlanDVHComponent' ||
                    component.className === 'MultiPlanDVHComponent') &&
                typeof DVHComponent === 'undefined'
            ) {
                await this.loadScriptIfNeeded('../shared/scripts/components/DVHComponent.js');
            }
            if (
                component.className === 'MultiPlanDVHComponent' &&
                typeof SinglePlanDVHComponent === 'undefined'
            ) {
                await this.loadScriptIfNeeded('../shared/scripts/components/SinglePlanDVHComponent.js');
            }
            if (component.className === 'ProtonSpotEditComponent') {
                await this.loadScriptIfNeeded('../shared/scripts/components/ROIComponent.js');
                await this.loadScriptIfNeeded('../shared/scripts/components/DOSEComponent.js');
                await this.loadScriptIfNeeded('../shared/scripts/components/CrossSectionView2DComponent.js');
                await this.loadScriptIfNeeded('../proton-client/scripts/ProtonBeamEyeViewComponent.js');
                await this.loadScriptIfNeeded('../proton-client/scripts/ProtonEnergyLayerListComponentPBS.js');
                await this.loadScriptIfNeeded('../shared/scripts/components/PromptSimpleConfirmCancelModalComponent.js');
            }
            if (component.filePath) {
                try {
                    // 清理旧全局定义，确保新脚本生效
                    if (typeof window[component.className] !== 'undefined') {
                        delete window[component.className];
                    }
                } catch (_) {
                    // ignore
                }
                await this.reloadScript(component.filePath);
            }
        } catch (error) {
            console.error('加载组件脚本失败:', error);
            componentContainer.innerHTML = `
                <div style="display: flex; align-items: center; justify-content: center; height: 100%; color: #ef4444;">
                    <div style="text-align: center;">
                        <i class="fas fa-times-circle" style="font-size: 48px; margin-bottom: 16px;"></i>
                        <p>组件脚本加载失败</p>
                        <p style="font-size: 12px; margin-top: 8px;">${error.message}</p>
                    </div>
                </div>
            `;
            return;
        }
        
        try {
            let instance = null;
            
            switch (component.className) {
                case 'BrachyView3DComponent':
                    if (typeof BrachyView3DComponent !== 'undefined') {
                        instance = new BrachyView3DComponent(componentContainer.id, {
                            enableToolbar: true,
                            enableRightClick: true
                        });
                    }
                    break;
                case 'CrossSectionView2DComponent':
                    if (typeof CrossSectionView2DComponent !== 'undefined') {
                        instance = new CrossSectionView2DComponent(componentContainer.id, {
                            enableToolbar: true,
                            enableLayerControl: true,
                            showDoseLegend: true,
                            contoursVisible: true  // 组件库预览：显示轮廓
                        });
                        
                        // 添加示例轮廓数据用于演示
                        setTimeout(() => {
                            if (!instance || !instance.imageData) {
                                setTimeout(arguments.callee, 100);
                                return;
                            }
                            
                            const imageWidth = instance.imageData.width;
                            const imageHeight = instance.imageData.height;
                            const centerX = imageWidth / 2;
                            const centerY = imageHeight / 2;
                            const radius = Math.min(imageWidth, imageHeight) * 0.15;
                            
                            // 添加轮廓1（黄色）
                            const contour1Points = [];
                            for (let i = 0; i < 8; i++) {
                                const angle = (i / 8) * Math.PI * 2;
                                contour1Points.push({
                                    x: centerX + radius * Math.cos(angle),
                                    y: centerY + radius * Math.sin(angle)
                                });
                            }
                            instance.addContour('demo-roi-1', contour1Points, '#FFFF00');
                            
                            // 添加轮廓2（绿色）
                            const contour2Points = [];
                            for (let i = 0; i < 8; i++) {
                                const angle = (i / 8) * Math.PI * 2;
                                contour2Points.push({
                                    x: centerX + radius * 1.5 * Math.cos(angle),
                                    y: centerY + radius * 1.5 * Math.sin(angle)
                                });
                            }
                            instance.addContour('demo-roi-2', contour2Points, '#00FF00');
                        }, 300);
                    }
                    break;

                case 'View3DComponent':
                    if (typeof View3DComponent !== 'undefined') {
                        instance = new View3DComponent(componentContainer.id, {
                            enableToolbar: true,
                            enableRightClick: true
                        });
                    }
                    break;

                case 'View3DFailedComponent':
                    if (typeof View3DFailedComponent !== 'undefined') {
                        instance = new View3DFailedComponent(componentContainer.id);
                    }
                    break;
                case 'SelectComponent':
                    if (typeof SelectComponent !== 'undefined') {
                        instance = SelectComponent.mountPreview(componentContainer);
                    }
                    break;

                case 'ProtonView3DComponent':
                    if (typeof ProtonView3DComponent !== 'undefined') {
                        instance = new ProtonView3DComponent(componentContainer.id, {
                            enableToolbar: true,
                            enableRightClick: true,
                            showBeams: true,
                            showROIs: true,
                            showIsocenter: true,
                            showToolbar: true,
                            showHeader: true,
                            toolbarTitle: '3D'
                        });
                    }
                    break;

                case 'PhotonView3DComponent':
                    if (typeof PhotonView3DComponent !== 'undefined') {
                        instance = new PhotonView3DComponent(componentContainer.id, {
                            enableToolbar: true,
                            enableRightClick: true,
                            showBeams: true,
                            showROIs: true,
                            showIsocenter: true,
                            showToolbar: true,
                            showHeader: true,
                            toolbarTitle: '3D'
                        });
                    }
                    break;
                    
                case 'CoronalView2DComponent':
                    if (typeof CoronalView2DComponent !== 'undefined') {
                        instance = new CoronalView2DComponent(componentContainer.id, {
                            enableToolbar: true,
                            enableLayerControl: true,
                            showDoseLegend: true,
                            contoursVisible: true  // 组件库预览：显示轮廓
                        });
                        
                        // 添加示例轮廓数据用于演示
                        setTimeout(() => {
                            if (!instance || !instance.imageData) {
                                setTimeout(arguments.callee, 100);
                                return;
                            }
                            
                            const imageWidth = instance.imageData.width;
                            const imageHeight = instance.imageData.height;
                            const centerX = imageWidth / 2;
                            const centerY = imageHeight / 2;
                            const radius = Math.min(imageWidth, imageHeight) * 0.15;
                            
                            // 添加轮廓1（黄色）
                            const contour1Points = [];
                            for (let i = 0; i < 8; i++) {
                                const angle = (i / 8) * Math.PI * 2;
                                contour1Points.push({
                                    x: centerX + radius * Math.cos(angle),
                                    y: centerY + radius * Math.sin(angle)
                                });
                            }
                            instance.addContour('demo-roi-1', contour1Points, '#FFFF00');
                            
                            // 添加轮廓2（绿色）
                            const contour2Points = [];
                            for (let i = 0; i < 8; i++) {
                                const angle = (i / 8) * Math.PI * 2;
                                contour2Points.push({
                                    x: centerX + radius * 1.5 * Math.cos(angle),
                                    y: centerY + radius * 1.5 * Math.sin(angle)
                                });
                            }
                            instance.addContour('demo-roi-2', contour2Points, '#00FF00');
                        }, 300);
                    }
                    break;
                    
                case 'SagittalView2DComponent':
                    if (typeof SagittalView2DComponent !== 'undefined') {
                        instance = new SagittalView2DComponent(componentContainer.id, {
                            enableToolbar: true,
                            enableLayerControl: true,
                            showDoseLegend: true,
                            contoursVisible: true  // 组件库预览：显示轮廓
                        });
                        
                        // 添加示例轮廓数据用于演示
                        setTimeout(() => {
                            if (!instance || !instance.imageData) {
                                setTimeout(arguments.callee, 100);
                                return;
                            }
                            
                            const imageWidth = instance.imageData.width;
                            const imageHeight = instance.imageData.height;
                            const centerX = imageWidth / 2;
                            const centerY = imageHeight / 2;
                            const radius = Math.min(imageWidth, imageHeight) * 0.15;
                            
                            // 添加轮廓1（黄色）
                            const contour1Points = [];
                            for (let i = 0; i < 8; i++) {
                                const angle = (i / 8) * Math.PI * 2;
                                contour1Points.push({
                                    x: centerX + radius * Math.cos(angle),
                                    y: centerY + radius * Math.sin(angle)
                                });
                            }
                            instance.addContour('demo-roi-1', contour1Points, '#FFFF00');
                            
                            // 添加轮廓2（绿色）
                            const contour2Points = [];
                            for (let i = 0; i < 8; i++) {
                                const angle = (i / 8) * Math.PI * 2;
                                contour2Points.push({
                                    x: centerX + radius * 1.5 * Math.cos(angle),
                                    y: centerY + radius * 1.5 * Math.sin(angle)
                                });
                            }
                            instance.addContour('demo-roi-2', contour2Points, '#00FF00');
                        }, 300);
                    }
                    break;
                    
                case 'SinglePlanDVHComponent':
                    if (typeof SinglePlanDVHComponent !== 'undefined') {
                        instance = new SinglePlanDVHComponent(componentContainer, {
                            enableToolbar: true,
                            enableContextMenu: true
                        });
                    }
                    break;

                case 'MultiPlanDVHComponent':
                    if (typeof MultiPlanDVHComponent !== 'undefined') {
                        instance = new MultiPlanDVHComponent(componentContainer, {
                            enableToolbar: true,
                            enableContextMenu: true
                        });
                    }
                    break;

                case 'LETdVHComponent':
                    if (typeof LETdVHComponent !== 'undefined') {
                        instance = new LETdVHComponent(componentContainer, {
                            enableToolbar: true,
                            enableContextMenu: true
                        });
                    }
                    break;

                case 'LETdStatisticsComponent':
                    if (typeof LETdStatisticsComponent !== 'undefined') {
                        instance = new LETdStatisticsComponent(componentContainer.id);
                    }
                    break;

                case 'LETComponent':
                    if (typeof LETComponent !== 'undefined') {
                        instance = new LETComponent(componentContainer.id, {
                            enableToolbar: true,
                            enableLayerControl: true,
                            contoursVisible: true
                        });

                        // 组件库预览：补充两条示例轮廓，增强“横截面视图”观感
                        setTimeout(() => {
                            if (!instance || !instance.imageData) {
                                setTimeout(arguments.callee, 100);
                                return;
                            }

                            const imageWidth = instance.imageData.width;
                            const imageHeight = instance.imageData.height;
                            const centerX = imageWidth / 2;
                            const centerY = imageHeight / 2;
                            const radius = Math.min(imageWidth, imageHeight) * 0.15;

                            const contour1Points = [];
                            for (let i = 0; i < 8; i++) {
                                const angle = (i / 8) * Math.PI * 2;
                                contour1Points.push({
                                    x: centerX + radius * Math.cos(angle),
                                    y: centerY + radius * Math.sin(angle)
                                });
                            }
                            instance.addContour('let-demo-roi-1', contour1Points, '#FFFF00');

                            const contour2Points = [];
                            for (let i = 0; i < 8; i++) {
                                const angle = (i / 8) * Math.PI * 2;
                                contour2Points.push({
                                    x: centerX + radius * 1.5 * Math.cos(angle),
                                    y: centerY + radius * 1.5 * Math.sin(angle)
                                });
                            }
                            instance.addContour('let-demo-roi-2', contour2Points, '#00FF00');
                        }, 300);
                    }
                    break;

                case 'FourDCTRobustnessEvaluationDVHComponent':
                    if (typeof FourDCTRobustnessEvaluationDVHComponent !== 'undefined') {
                        instance = new FourDCTRobustnessEvaluationDVHComponent(componentContainer, {
                            enableToolbar: true,
                            enableContextMenu: true
                        });
                    }
                    break;
                    
                case 'View3DComponent':
                    if (typeof View3DComponent !== 'undefined') {
                        instance = new View3DComponent(componentContainer, {
                            enableToolbar: true,
                            showBeams: true,
                            showROIs: true
                        });
                    }
                    break;
                    
                case 'PatientInfoComponent':
                    if (typeof PatientInfoComponent !== 'undefined') {
                        instance = new PatientInfoComponent(componentContainer);instance.render();
                    }
                    break;
                    
                case 'ROIComponent':
                    if (typeof ROIComponent !== 'undefined') {
                        instance = new ROIComponent(componentContainer.id, {
                            prefix: 'preview-'
                        });
                    }
                    break;
                    
                case 'POIComponent':
                    if (typeof POIComponent !== 'undefined') {
                        instance = new POIComponent(componentContainer.id, {
                            prefix: 'preview-'
                        });
                    }
                    break;
                    
                case 'RobustListComponent':
                    if (typeof RobustListComponent !== 'undefined') {
                        instance = new RobustListComponent(componentContainer.id, {
                            prefix: 'preview-'
                        });
                    }
                    break;

                case 'ScenarioListComponent':
                    if (typeof ScenarioListComponent !== 'undefined') {
                        instance = new ScenarioListComponent(componentContainer.id, {
                            prefix: 'preview-',
                            groupName: '1',
                            initialIndex: 3
                        });
                    }
                    break;

                case 'FourDCTScenarioListComponent':
                    if (typeof FourDCTScenarioListComponent !== 'undefined') {
                        instance = new FourDCTScenarioListComponent(componentContainer.id, {
                            prefix: 'preview-',
                            groupName: '1',
                            initialIndex: 3
                        });
                    }
                    break;
                    
                case 'DoseStatisticsComponent':
                    if (typeof DoseStatisticsComponent !== 'undefined') {
                        instance = new DoseStatisticsComponent(componentContainer.id, {
                            showDoseType: true
                        });
                    }
                    break;
                    
                case 'PatientManagementComponent':
                    if (typeof PatientManagementComponent !== 'undefined') {
                        instance = new PatientManagementComponent(componentContainer);
                        instance.render();
                    }
                    break;
                    
                case 'ProtonBeamEyeViewComponent':
                    if (typeof ProtonBeamEyeViewComponent !== 'undefined') {
                        instance = new ProtonBeamEyeViewComponent(componentContainer.id, {
                            onBeamSelect: (beamId) => console.log('Selected beam:', beamId),
                            showToolbar: true,
                            showHeader: true,
                            toolbarTitle: 'BEV'
                        });
                    }
                    break;

                case 'ProtonBeamListComponentPBS':
                    if (typeof ProtonBeamListComponentPBS !== 'undefined') {
                        instance = new ProtonBeamListComponentPBS(componentContainer.id, {
                            prefix: 'preview-',
                            onSelect: (beam) => console.log('Selected beam:', beam),
                            onAdd: () => console.log('Add beam'),
                            onEdit: (beam) => console.log('Edit beam:', beam),
                            onDelete: (beam) => console.log('Delete beam:', beam),
                            onCopy: (beam) => console.log('Copy beam:', beam),
                            onSort: (beams) => console.log('Sort beams:', beams)
                        });
                    }
                    break;

                case 'ProtonBeamListComponentPBSArc':
                    if (typeof ProtonBeamListComponentPBSArc !== 'undefined') {
                        instance = new ProtonBeamListComponentPBSArc(componentContainer.id, {
                            prefix: 'preview-',
                            onSelect: (beam) => console.log('Selected beam:', beam),
                            onAdd: () => console.log('Add beam'),
                            onEdit: (beam) => console.log('Edit beam:', beam),
                            onDelete: (beam) => console.log('Delete beam:', beam),
                            onCopy: (beam) => console.log('Copy beam:', beam),
                            onSort: (beams) => console.log('Sort beams:', beams)
                        });
                    }
                    break;

                case 'ProtonBeamOptimizationSettingsComponent':
                    if (typeof ProtonBeamOptimizationSettingsComponent !== 'undefined') {
                        instance = new ProtonBeamOptimizationSettingsComponent(componentContainer.id, {
                            prefix: 'preview-',
                            onSettingsChange: (beamId, field, value) =>
                                console.log('质子射束优化设置变更:', beamId, field, value)
                        });
                    }
                    break;

                case 'ProtonArcSettingsComponent':
                    if (typeof ProtonArcSettingsComponent !== 'undefined') {
                        instance = new ProtonArcSettingsComponent(componentContainer.id, {
                            prefix: 'preview-',
                            onSettingsChange: (beamId, field, value) =>
                                console.log('质子 Arc 设置变更:', beamId, field, value)
                        });
                    }
                    break;

                case 'DMLCBeamListComponent':
                    if (typeof DMLCBeamListComponent !== 'undefined') {
                        instance = new DMLCBeamListComponent(componentContainer.id, {
                            prefix: 'gallery-preview-',
                            onSelect: (beam) => console.log('DMLC 选中射束:', beam),
                            onChange: (e) => console.log('DMLC 字段变更:', e),
                            onToolbar: (e) => console.log('DMLC 工具栏:', e)
                        });
                    }
                    break;

                case 'PhotonProtonBeamOptimizationSettingsComponent':
                    if (typeof PhotonProtonBeamOptimizationSettingsComponent !== 'undefined') {
                        instance = new PhotonProtonBeamOptimizationSettingsComponent(componentContainer.id, {
                            prefix: 'gallery-preview-',
                            onSelect: (beam) => console.log('光子射束优化设置 选中:', beam),
                            onChange: (e) => console.log('光子射束优化设置 变更:', e)
                        });
                    }
                    break;

                case 'PhotonBeamEyeViewComponent':
                    if (typeof PhotonBeamEyeViewComponent !== 'undefined') {
                        instance = new PhotonBeamEyeViewComponent(componentContainer.id, {
                            showToolbar: true,
                            showHeader: true,
                            toolbarTitle: 'BEV',
                            onBeamSelect: (beamId) => console.log('光子 BEV 射束:', beamId)
                        });
                    }
                    break;

                case 'ProtonEnergyLayerListComponentPBS':
                    if (typeof ProtonEnergyLayerListComponentPBS !== 'undefined') {
                        instance = new ProtonEnergyLayerListComponentPBS(componentContainer.id, {
                            prefix: 'preview-',
                            beamName: 'Beam 1'
                        });
                    }
                    break;
                    
                case 'ModuleToolbarComponent':
                    if (typeof ModuleToolbarComponent !== 'undefined') {
                        const sampleTools = [
                            { id: 'image-fusion', icon: 'fas fa-layer-group', label: '图像融合', category: '常规' },
                            { id: 'move', icon: 'fas fa-arrows-alt', label: '移动', category: '常规' },
                            { id: 'rotate', icon: 'fas fa-redo', label: '旋转', category: '常规' },
                            { id: 'center-align', icon: 'fas fa-crosshairs', label: '中心对齐', category: '常规' },
                            { id: 'auto-align', icon: 'fas fa-magic', label: '自动对齐', category: '常规' },
                            { id: 'roi-poi-reg', icon: 'fas fa-cube', label: 'ROI/POI配准', category: '常规' },
                            { id: 'grayscale-reg', icon: 'fas fa-adjust', label: '灰度配准', category: '常规' },
                            { id: 'boundary-reg', icon: 'fas fa-vector-square', label: '边框配准', category: '常规' },
                            { id: 'deform-reg', icon: 'fas fa-wave-square', label: '形变配准', category: '常规' },
                            { id: 'roi-deform-reg', icon: 'fas fa-project-diagram', label: 'ROI形变配准', category: '常规' },
                            { id: 'deform-review', icon: 'fas fa-user-check', label: '形变审查', category: '审核' },
                            { id: 'dir-visual', icon: 'fas fa-network-wired', label: 'DIR可视化', category: '审核' },
                            { id: 'reset-reg', icon: 'fas fa-sync-alt', label: '重置配准', category: '常规' },
                            { id: 'save-reg', icon: 'fas fa-save', label: '保存配准', category: '常规' }
                        ];
                        instance = new ModuleToolbarComponent(componentContainer, {
                            tools: sampleTools,
                            categories: ['常规', 'QA', '审核'],
                            moduleId: 'component-gallery-demo',
                            onToolClick: (toolId) => console.log('Tool clicked:', toolId)
                        });
                    }
                    break;
                    
                case 'SequenceTreeComponent':
                    if (typeof SequenceTreeComponent !== 'undefined') {
                        instance = new SequenceTreeComponent(componentContainer.id, {
                            showFileInfo: false, // 组件库预览不展示文件信息面板
                            onSequenceSelect: (name) => console.log('Sequence selected:', name),
                            onFileSelect: (file) => console.log('File selected:', file),
                            onContextMenuAction: (action, file) => console.log('Context action:', action, file)
                        });
                    }
                    break;
                    
                case 'RegistrationComponent':
                    if (typeof RegistrationComponent !== 'undefined') {
                        instance = new RegistrationComponent(componentContainer.id, {
                            prefix: 'preview-',
                            onRegistrationSelect: (registrationId, element) => console.log('Registration selected:', registrationId),
                            showFileInfo: false
                        });
                    }
                    break;
                    
                case 'DOSEComponent':
                    if (typeof DOSEComponent !== 'undefined') {
                        instance = new DOSEComponent(componentContainer.id, {
                            prefix: 'preview-'
                        });
                    }
                    break;
                    
                case 'FileInfoComponent':
                    if (typeof FileInfoComponent !== 'undefined') {
                        instance = new FileInfoComponent(componentContainer.id, {
                            type: 'CT',
                            prefix: 'gallery-'
                        });
                    }
                    break;
                case 'PatientOverviewComponent':
                    if (typeof PatientOverviewComponent !== 'undefined') {
                        instance = new PatientOverviewComponent(componentContainer.id, {
                            patient: window.CurrentPatient.get()
                        });
                    }
                    break;

                case 'ProtonExportReportComponent':
                    if (typeof ProtonExportReportComponent !== 'undefined') {
                        instance = new ProtonExportReportComponent(componentContainer.id, {
                            mode: 'gallery-preview'
                        });
                    }
                    break;

                case 'BrachyExportReportNormalPlanComponent':
                    if (typeof BrachyExportReportNormalPlanComponent !== 'undefined') {
                        instance = new BrachyExportReportNormalPlanComponent(componentContainer.id, {
                            mode: 'gallery-preview'
                        });
                    }
                    break;

                case 'CreateRobustnessEvaluationComponent':
                    if (typeof CreateRobustnessEvaluationComponent !== 'undefined') {
                        componentContainer.style.height = '800px';
                        componentContainer.style.minHeight = '800px';
                        instance = new CreateRobustnessEvaluationComponent({
                            mountContainer: componentContainer,
                            onConfirm: (data) => console.log('Create robustness evaluation:', data),
                            onCancel: () => console.log('Cancel create robustness evaluation')
                        });
                        if (instance && typeof instance.show === 'function') {
                            setTimeout(() => instance.show(), 60);
                        }
                    }
                    break;

                case 'ProtonRobustnessSettingsComponent':
                    if (typeof ProtonRobustnessSettingsComponent !== 'undefined') {
                        componentContainer.style.height = '800px';
                        componentContainer.style.minHeight = '800px';
                        instance = new ProtonRobustnessSettingsComponent({
                            mountContainer: componentContainer,
                            onConfirm: (data) => console.log('Proton robustness settings:', data),
                            onCancel: () => console.log('Cancel proton robustness settings')
                        });
                        if (instance && typeof instance.show === 'function') {
                            setTimeout(() => instance.show(), 60);
                        }
                    }
                    break;

                case 'ProtonOptimizationSettingsComponent':
                    if (typeof ProtonOptimizationSettingsComponent !== 'undefined') {
                        componentContainer.style.height = '760px';
                        componentContainer.style.minHeight = '760px';
                        instance = new ProtonOptimizationSettingsComponent({
                            mountContainer: componentContainer,
                            onConfirm: (data) => console.log('Proton optimization settings:', data),
                            onCancel: () => console.log('Cancel proton optimization settings')
                        });
                        if (instance && typeof instance.show === 'function') {
                            setTimeout(() => instance.show(), 60);
                        }
                    }
                    break;

                case 'ProtonSpotEditComponent':
                    if (typeof ProtonSpotEditComponent !== 'undefined') {
                        componentContainer.style.height = '780px';
                        componentContainer.style.minHeight = '780px';
                        instance = new ProtonSpotEditComponent({
                            mountContainer: componentContainer,
                            onConfirm: (state) => console.log('Spot edit confirm:', state),
                            onCancel: () => console.log('Cancel spot edit')
                        });
                        if (instance && typeof instance.show === 'function') {
                            setTimeout(() => instance.show(), 60);
                        }
                    }
                    break;

                case 'ProtonRtvGenerateComponent':
                    if (typeof ProtonRtvGenerateComponent !== 'undefined') {
                        componentContainer.style.height = '560px';
                        componentContainer.style.minHeight = '560px';
                        instance = new ProtonRtvGenerateComponent({
                            mountContainer: componentContainer,
                            beams: [
                                { id: 'beam-1', name: 'Beam 1', iso: 'ISO1', rtvName: 'RTV1', rtvStatus: 'latest' },
                                { id: 'beam-2', name: 'Beam 2', iso: 'ISO1', rtvName: 'RTV2', rtvStatus: 'need-update' },
                                { id: 'beam-3', name: 'Beam 3', iso: 'ISO1', rtvName: 'RTV3', rtvStatus: 'manual' },
                                { id: 'beam-4', name: 'Beam 4', iso: 'ISO1' },
                                { id: 'beam-5', name: 'Beam 5', iso: '' }
                            ],
                            onConfirm: (beams) => console.log('RTV generate:', beams),
                            onCancel: () => console.log('Cancel RTV generate')
                        });
                        if (instance && typeof instance.show === 'function') {
                            setTimeout(() => instance.show(), 60);
                        }
                    }
                    break;

                case 'ProtonCreatePlanComponent':
                    if (typeof ProtonCreatePlanComponent !== 'undefined') {
                        componentContainer.style.height = '760px';
                        componentContainer.style.minHeight = '760px';
                        instance = new ProtonCreatePlanComponent({
                            mountContainer: componentContainer,
                            onConfirm: (data) => console.log('Create proton plan:', data),
                            onCancel: () => console.log('Cancel create proton plan')
                        });
                        if (instance && typeof instance.show === 'function') {
                            setTimeout(() => instance.show(), 60);
                        }
                    }
                    break;

                case 'DoseCalculationSettingsComponent':
                    if (typeof DoseCalculationSettingsComponent !== 'undefined') {
                        componentContainer.style.height = '760px';
                        componentContainer.style.minHeight = '760px';
                        instance = new DoseCalculationSettingsComponent({
                            mountContainer: componentContainer,
                            onConfirm: (data) => console.log('Dose calculation settings:', data),
                            onCancel: () => console.log('Cancel dose calculation settings')
                        });
                        if (instance && typeof instance.show === 'function') {
                            setTimeout(() => instance.show(), 60);
                        }
                    }
                    break;

                case 'PlanLibraryComponent':
                    if (typeof PlanLibraryComponent !== 'undefined') {
                        componentContainer.style.height = '920px';
                        componentContainer.style.minHeight = '920px';
                        instance = new PlanLibraryComponent({
                            mountContainer: componentContainer,
                            onConfirm: (data) => console.log('Plan library:', data),
                            onCancel: () => console.log('Cancel plan library')
                        });
                        if (instance && typeof instance.show === 'function') {
                            setTimeout(() => instance.show(), 60);
                        }
                    }
                    break;

                case 'ImportLegacyModalComponent':
                    if (typeof ImportLegacyModalComponent !== 'undefined') {
                        componentContainer.style.height = '760px';
                        componentContainer.style.minHeight = '760px';
                        instance = new ImportLegacyModalComponent({
                            mountContainer: componentContainer,
                            defaultTab: 'remote'
                        });
                        if (typeof instance.show === 'function') {
                            instance.show();
                        }
                    }
                    break;
                    
                case 'PlanComparisonDoseStatisticsComponent':
                    if (typeof PlanComparisonDoseStatisticsComponent !== 'undefined') {
                        instance = new PlanComparisonDoseStatisticsComponent(componentContainer.id, {
                            plan1Name: 'Plan 1',
                            plan2Name: 'Plan 2'
                        });
                    }
                    break;
                    
                case 'ChannelListComponent':
                    if (typeof ChannelListComponent !== 'undefined') {
                        instance = new ChannelListComponent(componentContainer.id, {
                            prefix: 'preview-',
                            onChannelSelect: (channel) => console.log('Channel selected:', channel),
                            onChannelChange: (channel, field, value) => console.log('Channel changed:', channel, field, value),
                            onChannelDelete: (channel) => console.log('Channel deleted:', channel),
                            onChannelAdd: (channel) => console.log('Channel added:', channel),
                            onExport: (channels) => console.log('Channels exported:', channels),
                            onImport: (channels) => console.log('Channels imported:', channels)
                        });
                    }
                    break;
                    
                case 'ChannelListBII2Component':
                    if (typeof ChannelListBII2Component !== 'undefined') {
                        instance = new ChannelListBII2Component(componentContainer.id, {
                            prefix: 'preview-',
                            onChannelSelect: (channel) => console.log('Channel selected:', channel),
                            onChannelChange: (channel, field, value) => console.log('Channel changed:', channel, field, value),
                            onChannelDelete: (channel) => console.log('Channel deleted:', channel),
                            onChannelAdd: (channel) => console.log('Channel added:', channel),
                            onExport: (channels) => console.log('Channels exported:', channels),
                            onImport: (channels) => console.log('Channels imported:', channels)
                        });
                    }
                    break;
                    
                case 'DwellControlComponent':
                    if (typeof DwellControlComponent !== 'undefined') {
                        instance = new DwellControlComponent(componentContainer.id, {
                            prefix: 'preview-',
                            onDwellPointSelect: (point) => console.log('Dwell point selected:', point),
                            onDwellPointChange: (point, field, value) => console.log('Dwell point changed:', point, field, value),
                            onDwellPointLockToggle: (point, locked) => console.log('Dwell point lock toggled:', point, locked)
                        });
                    }
                    break;
                    
                case 'ModelReconstructionComponent':
                    if (typeof ModelReconstructionComponent !== 'undefined') {
                        instance = new ModelReconstructionComponent(componentContainer.id, {
                            prefix: 'preview-',
                            onReconstruct: (data) => console.log('Model reconstruction:', data)
                        });
                    }
                    break;
                    
                case 'ClinicalTargetComponent':
                    if (typeof ClinicalTargetComponent !== 'undefined') {
                        instance = new ClinicalTargetComponent(componentContainer.id, {
                            prefix: 'preview-',
                            onTargetSelect: (target) => console.log('Clinical target selected:', target),
                            onTargetAdd: () => console.log('Add clinical target'),
                            onTargetEdit: (target) => console.log('Edit clinical target:', target),
                            onTargetDelete: (target) => console.log('Delete clinical target:', target),
                            onTargetExport: (targets) => console.log('Export clinical targets:', targets),
                            onTargetImport: () => console.log('Import clinical targets')
                        });
                    }
                    break;

                case 'DataTransferSettingsComponent':
                    if (typeof DataTransferSettingsComponent !== 'undefined') {
                        instance = new DataTransferSettingsComponent();
                        if (typeof instance.mount === 'function') {
                            instance.mount(componentContainer);
                        }
                    }
                    break;

                case 'DrawingTemplateSettingsComponent':
                    if (typeof DrawingTemplateSettingsComponent !== 'undefined') {
                        instance = new DrawingTemplateSettingsComponent();
                        if (typeof instance.mount === 'function') {
                            instance.mount(componentContainer);
                        }
                    }
                    break;

                case 'OrganLimitTemplateSettingsComponent':
                    if (typeof OrganLimitTemplateSettingsComponent !== 'undefined') {
                        instance = new OrganLimitTemplateSettingsComponent();
                        if (typeof instance.mount === 'function') {
                            instance.mount(componentContainer);
                        }
                    }
                    break;

                case 'OptimizationConstraintsComponent':
                    if (typeof OptimizationConstraintsComponent !== 'undefined') {
                        instance = new OptimizationConstraintsComponent();
                        if (typeof instance.mount === 'function') {
                            instance.mount(componentContainer);
                        }
                    }
                    break;

                case 'ThreeDShapeModalComponent':
                    if (typeof ThreeDShapeModalComponent !== 'undefined') {
                        instance = new ThreeDShapeModalComponent({
                            mountContainer: componentContainer,
                            reopenable: true,
                            center: { x: 0, y: 0, z: 0 },
                            imageBounds: {
                                x: { min: -30, max: 30 },
                                y: { min: -30, max: 30 },
                                z: { min: -25, max: 25 }
                            },
                            roiList: [
                                { id: 'body', name: 'Body', color: '#c8c8c8', type: 'EXTERNAL' },
                                { id: 'ptv', name: 'PTV', color: '#ff4d4f', type: 'PTV' },
                                { id: 'cord', name: 'SpinalCord', color: '#f5d76e', type: 'ORGAN' }
                            ],
                            poiList: [
                                { id: 'iso', name: 'ISO', x: 0, y: 0, z: 0 },
                                { id: 'marker', name: 'Marker1', x: 12.5, y: -8, z: 4.2 },
                                { id: 'ref-out', name: 'RefOut', x: 40, y: 0, z: 0 }
                            ],
                            onConfirm: (payload) => console.log('三维图形', payload),
                            onCancel: () => console.log('三维图形已关闭')
                        });
                        instance.show();
                    }
                    break;

                case 'PromptRichTextModalComponent':
                    if (typeof PromptRichTextModalComponent !== 'undefined') {
                        instance = new PromptRichTextModalComponent({ mountContainer: componentContainer });
                        if (typeof instance.show === 'function') {
                            instance.show();
                        }
                    }
                    break;

                case 'PromptSimpleConfirmCancelModalComponent':
                    if (typeof PromptSimpleConfirmCancelModalComponent !== 'undefined') {
                        instance = new PromptSimpleConfirmCancelModalComponent({ mountContainer: componentContainer });
                        if (typeof instance.show === 'function') {
                            instance.show();
                        }
                    }
                    break;

                case 'PromptProgressModalComponent':
                    if (typeof PromptProgressModalComponent !== 'undefined') {
                        instance = new PromptProgressModalComponent({ mountContainer: componentContainer });
                        if (typeof instance.show === 'function') {
                            instance.show();
                        }
                    }
                    break;

                case 'PromptSimpleConfirmModalComponent':
                    if (typeof PromptSimpleConfirmModalComponent !== 'undefined') {
                        instance = new PromptSimpleConfirmModalComponent({ mountContainer: componentContainer });
                        if (typeof instance.show === 'function') {
                            instance.show();
                        }
                    }
                    break;

                case 'PromptBatchResultModalComponent':
                    if (typeof PromptBatchResultModalComponent !== 'undefined') {
                        instance = new PromptBatchResultModalComponent({ mountContainer: componentContainer });
                        if (typeof instance.show === 'function') {
                            instance.show();
                        }
                    }
                    break;

                case 'ErrorModalComponent':
                    if (typeof ErrorModalComponent !== 'undefined') {
                        instance = new ErrorModalComponent({ mountContainer: componentContainer });
                        if (typeof instance.show === 'function') {
                            instance.show();
                        }
                    }
                    break;

                case 'WarningDeleteModalComponent':
                    if (typeof WarningDeleteModalComponent !== 'undefined') {
                        instance = new WarningDeleteModalComponent({ mountContainer: componentContainer });
                        if (typeof instance.show === 'function') {
                            instance.show();
                        }
                    }
                    break;

                case 'WarningRichTextModalComponent':
                    if (typeof WarningRichTextModalComponent !== 'undefined') {
                        instance = new WarningRichTextModalComponent({ mountContainer: componentContainer });
                        if (typeof instance.show === 'function') {
                            instance.show();
                        }
                    }
                    break;
                    
                default:
                    componentContainer.innerHTML = `
                        <div style="display: flex; align-items: center; justify-content: center; height: 100%; color: #6b7280;">
                            <div style="text-align: center;">
                                <i class="fas fa-exclamation-triangle" style="font-size: 48px; margin-bottom: 16px; opacity: 0.5;"></i>
                                <p>该组件暂未加载或不支持预览</p>
                                <p style="font-size: 12px; margin-top: 8px;">组件类：${component.className}</p>
                            </div>
                        </div>
                    `;}
            
            if (instance) {
                this.componentInstances.set(component.id, instance);
            }
            
        } catch (error) {
            console.error('加载组件失败:', error);
            componentContainer.innerHTML = `
                <div style="display: flex; align-items: center; justify-content: center; height: 100%; color: #ef4444;">
                    <div style="text-align: center;">
                        <i class="fas fa-times-circle" style="font-size: 48px; margin-bottom: 16px;"></i>
                        <p>组件加载失败</p>
                        <p style="font-size: 12px; margin-top: 8px;">${error.message}</p>
                    </div>
                </div>
            `;
        }
    }

    // 按需加载组件脚本（同一路径只加载一次）
    loadScriptIfNeeded(url) {
        if (this.scriptPromises.has(url)) {
            return this.scriptPromises.get(url);
        }

        if (!url) {
            const resolved = Promise.resolve();
            this.scriptPromises.set(url, resolved);
            return resolved;
        }

        // 规范化目标路径用于去重（忽略 query）
        const targetUrl = new URL(url, window.location.href);
        const targetKey = targetUrl.pathname;

        // 如果页面上已有该脚本，直接返回
        const existed = Array.from(document.scripts).some(s => {
            if (!s.src) return false;
            const existingUrl = new URL(s.src, window.location.href);
            const existingKey = existingUrl.pathname;
            return existingKey === targetKey;
        });
        if (existed) {
            const resolved = Promise.resolve();
            this.scriptPromises.set(url, resolved);
            return resolved;
        }

        const promise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = url;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error(`无法加载脚本: ${url}`));
            document.body.appendChild(script);
        });

        this.scriptPromises.set(url, promise);
        return promise;
    }

    // 强制重新加载脚本：移除旧 script + 自动 cache-bust 重拉最新内容
    reloadScript(url) {
        if (!url) return Promise.resolve();

        const targetUrl = new URL(url, window.location.href);
        // cache bust：确保即使浏览器缓存了相同路径脚本，也会重新拉取最新内容
        targetUrl.searchParams.set('_t', String(Date.now()));

        // 移除同 pathname 的旧脚本（忽略 query），避免旧代码继续生效
        Array.from(document.scripts).forEach(s => {
            if (!s.src) return;
            try {
                const existingUrl = new URL(s.src, window.location.href);
                if (existingUrl.pathname === targetUrl.pathname) {
                    s.parentNode && s.parentNode.removeChild(s);
                }
            } catch (_) {
                // ignore
            }
        });

        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = targetUrl.toString();
            script.onload = () => resolve();
            script.onerror = () => reject(new Error(`无法加载脚本: ${targetUrl.toString()}`));
            document.body.appendChild(script);
        });
    }
    
    // 刷新预览
    refreshPreview() {
        if (this.currentComponent) {
            this.loadComponentInstance(this.currentComponent);
        }
    }
    
    // 切换全屏
    toggleFullscreen() {
        const previewContainer = document.querySelector('.detail-preview-container');
        if (!previewContainer) return;
        
        if (!document.fullscreenElement) {
            previewContainer.requestFullscreen().catch(err => {
                console.error('无法进入全屏:', err);
            });
        } else {
            document.exitFullscreen();
        }
    }
    
    // 绑定事件
    bindEvents() {
        // 搜索
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchKeyword = e.target.value.trim();
                // 搜索时展开所有项目
                if (this.searchKeyword) {
                    Object.keys(this.projects).forEach(key => {
                        this.expandedProjects.add(key);
                    });
                }
                this.renderComponentTree();
            });
        }
        
        // 树节点点击事件（使用事件委托）
        const treeContainer = document.getElementById('componentTree');
        if (treeContainer) {
            treeContainer.addEventListener('click', (e) => {
                // 项目头部点击
                const projectHeader = e.target.closest('.tree-project-header');
                if (projectHeader) {
                    const project = projectHeader.closest('.tree-project');
                    const projectKey = project.dataset.project;
                    this.toggleProject(projectKey);
                    return;
                }
                
                // 组件项点击
                const componentItem = e.target.closest('.tree-component-item');
                if (componentItem) {
                    const componentId = componentItem.dataset.componentId;
                    const projectKey = componentItem.dataset.project;
                    this.selectComponent(componentId, projectKey);
                    return;
                }
            });
        }
    }
}

// 初始化
let gallery;
document.addEventListener('DOMContentLoaded', () => {
    gallery = new ComponentGallery();
});