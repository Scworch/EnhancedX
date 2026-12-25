// ==UserScript==
// @name         EnhancedX
// @namespace    https://x.com/
// @author       Scworch
// @version      4.1.0
// @description  A customizable userscript that enhances X.com and Twitter
// @match        https://x.com/*
// @match        https://twitter.com/*
// @require      https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js
// @grant        GM_xmlhttpRequest
// @grant        GM_download
// @grant        GM_getValue
// @grant        GM_setValue
// @connect      cdn.syndication.twimg.com
// @connect      api.fxtwitter.com
// @connect      video.twimg.com
// @connect      pbs.twimg.com
// @connect      abs.twimg.com
// @connect      abs-0.twimg.com
// @connect      ton.twimg.com
// @run-at       document-start
// @updateURL    https://raw.githubusercontent.com/Scworch/EnhancedX/main/enhanced-x.user.js
// @downloadURL  https://raw.githubusercontent.com/Scworch/EnhancedX/main/enhanced-x.user.js
// @supportURL   https://github.com/Scworch/EnhancedX
// ==/UserScript==

(() => {
    'use strict';

    const BUTTON_CLASS = 'tm-x-download-button';
    const COPY_BUTTON_CLASS = 'tm-x-copy-image-button';
    const SCREENSHOT_BUTTON_CLASS = 'tm-x-post-screenshot-button';
    const SCREENSHOT_QUEUE_BUTTON_CLASS = 'tm-x-screenshot-queue-button';
    const SETTINGS_ENTRY_CLASS = 'tm-x-settings-entry';
    const SETTINGS_OVERLAY_CLASS = 'tm-x-settings-overlay';
    const SETTINGS_DIALOG_CLASS = 'tm-x-settings-dialog';
    const BATCH_SCREENSHOT_OVERLAY_CLASS = 'tm-x-batch-screenshot-overlay';
    const BATCH_SCREENSHOT_DIALOG_CLASS = 'tm-x-batch-screenshot-dialog';
    const AUTOPLAY_SAFE_ZONE_HEIGHT = 300;
    const DOWNLOAD_ICON = `
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M12 3v12m0 0 5-5m-5 5-5-5M5 17v3h14v-3"
                fill="none" stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
    const LOADING_ICON = `
        <svg class="tm-x-download-spinner" viewBox="0 0 24 24"
            aria-hidden="true" focusable="false">
            <circle cx="12" cy="12" r="9" fill="none"
                stroke="currentColor" stroke-width="2.5"
                stroke-linecap="round" stroke-dasharray="42 15"/>
        </svg>`;
    const COPY_ICON = `
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M8 8V4h12v12h-4M4 8h12v12H4z"
                fill="none" stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
    const COPIED_ICON = `
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="m5 12 4 4L19 6" fill="none"
                stroke="currentColor" stroke-width="2"
                stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
    const SETTINGS_DEFAULTS = {
        videoDownloadButton: true,
        imageCopyButton: true,
        postScreenshotButton: true,
        hoverVideoPlayback: true,
        screenshotLayoutDebug: false,
        screenshotTheme: 'site'
    };
    const settings = Object.fromEntries(
        Object.entries(SETTINGS_DEFAULTS).map(([key, defaultValue]) => [
            key,
            GM_getValue(`enhancedx.${key}`, defaultValue)
        ])
    );
    const FEATURE_SETTINGS = [
        {
            key: 'videoDownloadButton',
            label: 'Сохранение видео',
            description: 'Добавляет кнопку загрузки видео и GIF на публикации.'
        },
        {
            key: 'imageCopyButton',
            label: 'Копирование изображения',
            description: 'Добавляет кнопку копирования фотографии в буфер обмена.'
        },
        {
            key: 'postScreenshotButton',
            label: 'Скриншот публикации',
            description: 'Добавляет кнопки скриншота и очереди публикаций.'
        },
        {
            key: 'hoverVideoPlayback',
            label: 'Автовоспроизведение',
            description: 'Запускает видео под курсором и останавливает его, когда вы уходите.'
        },
        {
            key: 'screenshotLayoutDebug',
            label: 'Отладка границ скриншота',
            description: 'Показывает границы DOM, размеры, отступы, clipping и маски на скриншоте.'
        }
    ];
    if (!['site', 'light', 'dark'].includes(settings.screenshotTheme)) {
        settings.screenshotTheme = SETTINGS_DEFAULTS.screenshotTheme;
    }
    const SCREENSHOT_ICON = `
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H9l1.5-2h3L15 6h2.5A2.5 2.5 0 0 1 20 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5z"
                fill="none" stroke="currentColor" stroke-width="1.8"
                stroke-linecap="round" stroke-linejoin="round"/>
            <circle cx="12" cy="13" r="3.25" fill="none"
                stroke="currentColor" stroke-width="1.8"/>
        </svg>`;
    const SETTINGS_ICON = `
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M12 8.25a3.75 3.75 0 1 0 0 7.5 3.75 3.75 0 0 0 0-7.5Z"
                fill="none" stroke="currentColor" stroke-width="1.7"/>
            <path d="m19.4 15 .1.1a1.65 1.65 0 1 1-2.33 2.33l-.1-.1a1.65 1.65 0 0 0-2.8 1.17v.15a1.65 1.65 0 1 1-3.3 0v-.15a1.65 1.65 0 0 0-2.8-1.17l-.1.1a1.65 1.65 0 1 1-2.33-2.33l.1-.1a1.65 1.65 0 0 0-1.17-2.8h-.15a1.65 1.65 0 1 1 0-3.3h.15a1.65 1.65 0 0 0 1.17-2.8l-.1-.1a1.65 1.65 0 1 1 2.33-2.33l.1.1a1.65 1.65 0 0 0 2.8-1.17v-.15a1.65 1.65 0 1 1 3.3 0v.15a1.65 1.65 0 0 0 2.8 1.17l.1-.1a1.65 1.65 0 1 1 2.33 2.33l-.1.1a1.65 1.65 0 0 0 1.17 2.8h.15a1.65 1.65 0 1 1 0 3.3h-.15A1.65 1.65 0 0 0 19.4 15Z"
                fill="none" stroke="currentColor" stroke-width="1.5"
                stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
    const SCREENSHOT_CANCEL_ICON = `
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <circle class="tm-x-download-spinner" cx="12" cy="12" r="9" fill="none"
                stroke="currentColor" stroke-width="2.5"
                stroke-linecap="round" stroke-dasharray="42 15"/>
            <path d="m9 9 6 6m0-6-6 6" fill="none"
                stroke="currentColor" stroke-width="2.2"
                stroke-linecap="round"/>
        </svg>`;
    const SCREENSHOT_QUEUE_ADD_ICON = `
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M12 5v14M5 12h14" fill="none"
                stroke="currentColor" stroke-width="2"
                stroke-linecap="round"/>
        </svg>`;
    const SCREENSHOT_QUEUE_REMOVE_ICON = `
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="m6 6 12 12M18 6 6 18" fill="none"
                stroke="currentColor" stroke-width="2"
                stroke-linecap="round"/>
        </svg>`;
    const originalContainerPositions = new WeakMap();
    const screenshotOperations = new WeakMap();
    const copyButtonImageTargets = new WeakMap();
    const screenshotPostKeys = new WeakMap();
    const screenshotQueue = [];
    const screenshotQueueByKey = new Map();
    const audioHoverTargets = new WeakSet();
    const configuredVideos = new WeakSet();
    const observedVideos = new WeakSet();
    const resumeEligibleVideos = new WeakSet();
    const manuallyPausedVideos = new WeakSet();
    const programmaticPauseRequests = new WeakSet();
    const videoPlayPending = new WeakSet();
    const videoPlayRequests = new WeakMap();
    const audioStartRequested = new WeakSet();
    const articleHoverTargets = new WeakSet();
    const videoArticles = new WeakMap();
    const managedVideos = new Set();
    const resumeOnForeground = new WeakSet();
    let screenshotColorContext = null;
    const screenshotColorCache = new Map();
    let videoObserver = null;
    let lastPointerPosition = null;
    let hoveredPlaybackVideo = null;
    let settingsOverlay = null;
    let settingsEntry = null;
    let batchScreenshotOverlay = null;
    let batchScreenshotDialog = null;
    let batchScreenshotInitiator = null;
    let batchScreenshotSequence = 0;
    let screenshotQueueSaving = false;
    let screenshotCaptureScheduled = false;
    let screenshotCaptureRunning = false;
    let scanFrame = 0;
    let initialized = false;

    function updateSettingsPanel() {
        if (!settingsOverlay) {
            return;
        }

        for (const toggle of settingsOverlay.querySelectorAll(
            '[data-setting-toggle]'
        )) {
            const key = toggle.dataset.settingToggle;
            const enabled = Boolean(settings[key]);
            toggle.setAttribute('aria-checked', String(enabled));
            toggle.dataset.enabled = String(enabled);
        }

        const themeSelect = settingsOverlay.querySelector(
            '[data-setting-theme]'
        );
        if (themeSelect) {
            themeSelect.value = settings.screenshotTheme;
        }

    }

    function setSetting(key, value) {
        settings[key] = value;
        GM_setValue(`enhancedx.${key}`, value);

        if (key === 'hoverVideoPlayback' && !value) {
            stopHoverPlayback();
        }

        scan();
        updateSettingsPanel();
        updateBatchScreenshotDialog();
    }

    function closeSettingsPanel() {
        if (!settingsOverlay || settingsOverlay.hidden) {
            return;
        }

        settingsOverlay.hidden = true;
        settingsEntry?.focus();
    }

    function openSettingsPanel() {
        if (!settingsOverlay) {
            return;
        }

        const sidebar = findPrimaryNavigation();
        const sidebarColor = sidebar
            ? getRgb(getComputedStyle(sidebar).color)
            : null;
        if (sidebarColor) {
            settingsOverlay.style.colorScheme =
                getLuminance(sidebarColor) > 0.5 ? 'dark' : 'light';
        }

        updateSettingsPanel();
        settingsOverlay.hidden = false;
        settingsOverlay.querySelector('[data-setting-close]')?.focus();
    }

    function createSettingsPanel() {
        if (settingsOverlay) {
            return;
        }

        const overlay = document.createElement('div');
        overlay.className = SETTINGS_OVERLAY_CLASS;
        overlay.hidden = true;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) {
                closeSettingsPanel();
            }
        });

        const dialog = document.createElement('section');
        dialog.className = SETTINGS_DIALOG_CLASS;
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-labelledby', 'tm-x-settings-title');
        dialog.addEventListener('click', (event) => event.stopPropagation());

        const heading = document.createElement('header');
        heading.className = 'tm-x-settings-header';
        const title = document.createElement('h2');
        title.id = 'tm-x-settings-title';
        title.textContent = 'Настройки EnhancedX';

        const closeButton = document.createElement('button');
        closeButton.className = 'tm-x-settings-close';
        closeButton.type = 'button';
        closeButton.dataset.settingClose = '';
        closeButton.setAttribute('aria-label', 'Закрыть настройки');
        closeButton.textContent = '×';
        closeButton.addEventListener('click', closeSettingsPanel);
        heading.append(title, closeButton);
        dialog.appendChild(heading);

        const description = document.createElement('p');
        description.className = 'tm-x-settings-intro';
        description.textContent = 'Включайте только те функции, которые вам нужны.';
        dialog.appendChild(description);

        const featureList = document.createElement('div');
        featureList.className = 'tm-x-settings-list';
        for (const feature of FEATURE_SETTINGS) {
            const row = document.createElement('div');
            row.className = 'tm-x-settings-row';

            const copy = document.createElement('div');
            copy.className = 'tm-x-settings-copy';
            const label = document.createElement('h3');
            label.textContent = feature.label;
            const detail = document.createElement('p');
            detail.textContent = feature.description;
            copy.append(label, detail);

            const toggle = document.createElement('button');
            toggle.className = 'tm-x-settings-toggle';
            toggle.type = 'button';
            toggle.dataset.settingToggle = feature.key;
            toggle.setAttribute('role', 'switch');
            toggle.setAttribute('aria-label', feature.label);
            toggle.addEventListener('click', () => {
                setSetting(feature.key, !settings[feature.key]);
            });

            row.append(copy, toggle);
            featureList.appendChild(row);
        }
        dialog.appendChild(featureList);

        const themeRow = document.createElement('div');
        themeRow.className = 'tm-x-settings-row tm-x-settings-theme-row';
        const themeCopy = document.createElement('div');
        themeCopy.className = 'tm-x-settings-copy';
        const themeLabel = document.createElement('h3');
        themeLabel.textContent = 'Тема скриншота';
        const themeDescription = document.createElement('p');
        themeDescription.textContent = 'Выберите оформление скопированного скриншота.';
        themeCopy.append(themeLabel, themeDescription);

        const themeSelect = document.createElement('select');
        themeSelect.className = 'tm-x-settings-select';
        themeSelect.dataset.settingTheme = '';
        themeSelect.setAttribute('aria-label', 'Тема скриншота');
        for (const [value, label] of [
            ['site', 'Как на сайте'],
            ['light', 'Светлая'],
            ['dark', 'Тёмная']
        ]) {
            const option = document.createElement('option');
            option.value = value;
            option.textContent = label;
            themeSelect.appendChild(option);
        }
        themeSelect.addEventListener('change', () => {
            setSetting('screenshotTheme', themeSelect.value);
        });
        themeRow.append(themeCopy, themeSelect);
        dialog.appendChild(themeRow);

        overlay.appendChild(dialog);
        document.body.appendChild(overlay);
        settingsOverlay = overlay;
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && !settingsOverlay.hidden) {
                closeSettingsPanel();
            }
        });
        updateSettingsPanel();
    }

    function ensureSettingsEntry() {
        const sidebar = findPrimaryNavigation();
        if (!sidebar) {
            return;
        }

        for (const oldEntry of document.querySelectorAll(
            `nav .${SETTINGS_ENTRY_CLASS}`
        )) {
            if (oldEntry !== settingsEntry) {
                oldEntry.remove();
            }
        }

        const moreTrigger = sidebar.querySelector(
            'button[aria-haspopup="menu"][data-slot="xds-menu-trigger"]'
        );
        const menu = getOpenMoreMenu(moreTrigger);
        if (!menu) {
            return;
        }

        if (!settingsEntry) {
            settingsEntry = document.createElement('button');
            settingsEntry.className = SETTINGS_ENTRY_CLASS;
            settingsEntry.type = 'button';
            settingsEntry.setAttribute('aria-label', 'Настройки EnhancedX');
            settingsEntry.title = 'Настройки EnhancedX';
            settingsEntry.setAttribute('role', 'menuitem');
            settingsEntry.setAttribute('data-slot', 'xds-menu-item');
            settingsEntry.tabIndex = -1;

            const iconSlot = document.createElement('span');
            iconSlot.className =
                'relative shrink-0 [&_svg]:size-[20px] tm-x-settings-icon';
            const nativeIcon = menu.querySelector(
                'svg[data-icon="icon-settings"]'
            ) || document.querySelector('svg[data-icon="icon-settings"]');
            if (nativeIcon) {
                const icon = nativeIcon.cloneNode(true);
                icon.setAttribute('aria-hidden', 'true');
                icon.removeAttribute('role');
                iconSlot.appendChild(icon);
            } else {
                iconSlot.innerHTML = SETTINGS_ICON;
            }

            const label = document.createElement('span');
            label.className = 'relative min-w-0 flex-1';
            label.textContent = 'Настройки EnhancedX';
            settingsEntry.append(iconSlot, label);
            settingsEntry.addEventListener('click', () => {
                const menu = settingsEntry.closest('[role="menu"]');
                if (menu) {
                    const menuTrigger = Array.from(
                        document.querySelectorAll(
                            'button[aria-haspopup="menu"]'
                        )
                    ).find((trigger) =>
                        (menu.id &&
                            trigger.getAttribute('aria-controls') === menu.id) ||
                        trigger.getAttribute('aria-expanded') === 'true'
                    );
                    menuTrigger?.click();
                }
                openSettingsPanel();
            });
            settingsEntry.addEventListener('keydown', (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    openSettingsPanel();
                }
            });
        }

        settingsEntry.classList.add(
            'relative',
            'flex',
            'cursor-pointer',
            'items-center',
            'font-medium',
            'outline-hidden',
            'transition-[background-color]',
            'duration-100',
            'ease-out',
            'text-primary',
            'gap-3',
            'px-3',
            'py-[10px]',
            'text-body',
            'rounded-md'
        );
        if (settingsEntry.parentElement !== menu) {
            menu.appendChild(settingsEntry);
        }
    }

    function getOpenMoreMenu(trigger) {
        const isOpen = trigger &&
            (trigger.getAttribute('aria-expanded') === 'true' ||
                trigger.getAttribute('data-state') === 'open');
        const menus = Array.from(document.querySelectorAll(
            '[role="menu"]'
        )).filter((menu) => {
            const rect = menu.getBoundingClientRect();
            const menuText = menu.textContent || '';
            const isMoreMenu =
                /(?:настройки и конфиденциальност|settings and privacy)/i
                    .test(menuText) ||
                /(?:списки|сообщества|communities|create audio room)/i
                    .test(menuText);
            return (
                (!menu.hasAttribute('data-closed') ||
                    menu.getAttribute('data-closed') === 'false') &&
                rect.width > 0 &&
                rect.height > 0 &&
                isMoreMenu
            );
        });
        if (!isOpen || !menus.length) {
            return null;
        }
        const controls = trigger.getAttribute('aria-controls');
        if (controls) {
            const controlledMenu = menus.find((menu) =>
                menu.id === controls
            );
            if (controlledMenu) {
                return controlledMenu;
            }
        }
        if (menus.length === 1) {
            return menus[0];
        }

        const triggerRect = trigger.getBoundingClientRect();
        return menus.reduce((nearest, menu) => {
            const rect = menu.getBoundingClientRect();
            const distanceX = Math.max(
                rect.left - triggerRect.right,
                triggerRect.left - rect.right,
                0
            );
            const distanceY = Math.max(
                rect.top - triggerRect.bottom,
                triggerRect.top - rect.bottom,
                0
            );
            const distance = Math.hypot(distanceX, distanceY);
            return distance < nearest.distance
                ? { menu, distance }
                : nearest;
        }, { menu: null, distance: Infinity }).menu;
    }

    // ------------------------------------------------------------
    // Utils
    // ------------------------------------------------------------

    function findPrimaryNavigation() {
        const navs = Array.from(document.querySelectorAll('nav'));
        const routeNavigation = navs.find((nav) =>
            Array.from(nav.querySelectorAll('a[href]')).some((link) => {
                try {
                    const url = new URL(link.href, location.origin);
                    return url.origin === location.origin &&
                        /^\/(?:home|explore|notifications|i\/(?:connect_people|chat|calls|grok|history|premium_sign_up))$/.test(
                            url.pathname
                        );
                } catch {
                    return false;
                }
            })
        );
        return routeNavigation ||
            document.querySelector(
                '[data-testid="AppTabBar"], ' +
                'nav[aria-label="Primary"], ' +
                'nav[aria-label="Основная навигация"], ' +
                'nav[aria-label="Основной"], ' +
                'header[role="banner"] nav, ' +
                'nav[role="navigation"]'
            );
    }

    function isPostArticle(article) {
        if (article.closest('[data-tm-screenshot-staging]')) {
            return false;
        }
        if (article.matches('[data-testid="tweet"], [role="article"]')) {
            return true;
        }

        const postLink = article.closest('[data-href*="/status/"]');
        return Boolean(
            postLink &&
            /\/[^/?#]+\/status\/\d+(?:[/?#]|$)/.test(
                postLink.getAttribute('data-href') || ''
            )
        );
    }

    function getPostArticles(root = document) {
        return Array.from(root.querySelectorAll('article'))
            .filter(isPostArticle);
    }

    function findPostArticle(element) {
        const article = element instanceof Element
            ? element.closest('article')
            : null;
        return article && isPostArticle(article) ? article : null;
    }

    function getScreenshotRoot(article) {
        const card = article.closest('[data-href*="/status/"]');
        return card &&
            /\/[^/?#]+\/status\/\d+(?:[/?#]|$)/.test(
                card.getAttribute('data-href') || ''
            )
            ? card
            : article;
    }

    function getTweetInfo(article) {
        const links = article.querySelectorAll('a[href*="/status/"]');

        const timeLink = Array.from(links).find((link) =>
            link.querySelector('time') ||
            link.matches('a[role="link"]:has(time)')
        );
        if (timeLink) {
            const match = timeLink.href.match(
                /https?:\/\/(?:x\.com|twitter\.com)\/([^/]+)\/status\/(\d+)/
            );
            if (match) {
                return { username: match[1], id: match[2], url: match[0] };
            }
        }

        for (const link of links) {
            const match = link.href.match(
                /https?:\/\/(?:x\.com|twitter\.com)\/([^/]+)\/status\/(\d+)/
            );

            if (match) {
                return {
                    username: match[1],
                    id: match[2],
                    url: match[0]
                };
            }
        }

        return null;
    }

    function getVideos(article) {
        return Array.from(article.querySelectorAll('video'));
    }

    function getPostImageItems(article) {
        const photoContainer = article.querySelector(
            '[data-testid="tweetPhoto"]'
        );
        const candidates = photoContainer
            ? Array.from(photoContainer.querySelectorAll('img'))
            : Array.from(article.querySelectorAll('img'));
        const containers = new Set();
        return candidates
            .filter((image) =>
                /pbs\.twimg\.com\/media\//i.test(
                    image.currentSrc || image.src
                )
            )
            .map((image) => ({
                image,
                container: getPostImageContainer(image, photoContainer, article)
            }))
            .filter(({ container }) => {
                if (containers.has(container)) {
                    return false;
                }
                containers.add(container);
                return true;
            });
    }

    function getPostImageContainer(image, photoContainer, article) {
        const anchor = image.closest('a');
        if (anchor && anchor !== article &&
            anchor.querySelectorAll('img').length === 1) {
            return anchor;
        }

        const boundary = photoContainer || article;
        let container = image.parentElement || image;
        for (let depth = 0; depth < 5; depth += 1) {
            const parent = container.parentElement;
            if (
                !parent ||
                parent === boundary ||
                parent.querySelectorAll('img').length > 1
            ) {
                break;
            }
            container = parent;
        }
        return container === image ? image.parentElement || article : container;
    }

    function getImageUrlCandidates(image) {
        const candidates = new Set();
        for (const source of [image.currentSrc, image.src]) {
            if (!source) {
                continue;
            }

            try {
                const url = new URL(source, document.baseURI);
                if (
                    url.hostname === 'pbs.twimg.com' &&
                    /\/media\//i.test(url.pathname)
                ) {
                    const originalUrl = new URL(url.href);
                    originalUrl.searchParams.set('name', 'orig');
                    candidates.add(originalUrl.href);
                }
                candidates.add(url.href);
            } catch (error) {
                console.warn('[EnhancedX] Invalid image URL:', source, error);
            }
        }
        return Array.from(candidates);
    }

    async function requestPostImageBlob(image) {
        let lastError;
        for (const url of getImageUrlCandidates(image)) {
            try {
                return await requestBlob(url);
            } catch (error) {
                lastError = error;
            }
        }
        throw lastError || new Error('Не удалось определить URL изображения.');
    }

    function getMediaContainer(article, video) {
        return (video && video.closest('[data-testid="videoPlayer"]')) ||
            (!video && article.querySelector('[data-testid="videoPlayer"]')) ||
            (video && video.parentElement) ||
            null;
    }

    function isGifVideo(video) {
        const player = getMediaContainer(video.closest('article'), video);
        const gifMarker = player?.querySelector(
            '[aria-label="GIF" i], [data-testid*="gif" i]'
        );
        const mediaUrl = `${video.currentSrc} ${video.src} ${video.poster}`;

        return Boolean(
            video.loop ||
            video.hasAttribute('loop') ||
            gifMarker ||
            /(?:tweet_video|\/gif(?:\/|[?#])|\.gif(?:[?#]|$))/i.test(mediaUrl)
        );
    }

    function prepareMediaContainer(container) {
        container.classList.add('tm-x-media-controls');
        if (getComputedStyle(container).position !== 'static') {
            return;
        }

        originalContainerPositions.set(container, {
            value: container.style.getPropertyValue('position'),
            priority: container.style.getPropertyPriority('position')
        });
        container.style.setProperty('position', 'relative');
    }

    function restoreMediaContainer(container) {
        container?.classList.remove('tm-x-media-controls');
        const previousPosition = originalContainerPositions.get(container);

        if (!previousPosition) {
            return;
        }

        if (previousPosition.value) {
            container.style.setProperty(
                'position',
                previousPosition.value,
                previousPosition.priority
            );
        } else {
            container.style.removeProperty('position');
        }

        originalContainerPositions.delete(container);
    }

    function isOutsideAutoplaySafeZone(video) {
        const bounds = video.getBoundingClientRect();

        return bounds.bottom > 0 &&
            bounds.top < window.innerHeight - AUTOPLAY_SAFE_ZONE_HEIGHT;
    }

    function startVideoWithAudio(video) {
        if (
            manuallyPausedVideos.has(video) ||
            !settings.hoverVideoPlayback ||
            document.hidden
        ) {
            return false;
        }

        if (!video.paused || videoPlayPending.has(video)) {
            return false;
        }

        const request = {};
        videoPlayRequests.set(video, request);
        videoPlayPending.add(video);
        audioStartRequested.add(video);
        video.muted = false;
        if (video.volume === 0) {
            video.volume = 1;
        }

        const finishRequest = () => {
            if (videoPlayRequests.get(video) === request) {
                videoPlayRequests.delete(video);
                videoPlayPending.delete(video);
                audioStartRequested.delete(video);
            }
        };
        let triedMutedFallback = false;
        const pauseAfterRequest = () => {
            if (!video.paused) {
                programmaticPauseRequests.add(video);
                video.pause();
            }
        };
        const play = (mutedFallback = false) => {
            if (mutedFallback) {
                triedMutedFallback = true;
                audioStartRequested.delete(video);
                video.muted = true;
            }

            let playRequest;
            try {
                playRequest = video.play();
            } catch (error) {
                onPlayFailure(error);
                return;
            }

            Promise.resolve(playRequest).then(() => {
                if (videoPlayRequests.get(video) !== request) {
                    if (
                        !videoPlayRequests.has(video) &&
                        !manuallyPausedVideos.has(video)
                    ) {
                        pauseAfterRequest();
                    }
                    return;
                }

                if (
                    manuallyPausedVideos.has(video) ||
                    !settings.hoverVideoPlayback ||
                    document.hidden
                ) {
                    if (document.hidden && resumeEligibleVideos.has(video)) {
                        resumeOnForeground.add(video);
                    }
                    finishRequest();
                    pauseAfterRequest();
                    return;
                }

                if (audioStartRequested.has(video)) {
                    video.muted = false;
                }
                finishRequest();
            }).catch(onPlayFailure);
        };
        const onPlayFailure = (error) => {
            if (videoPlayRequests.get(video) !== request) {
                return;
            }

            if (
                error?.name === 'NotAllowedError' &&
                !triedMutedFallback &&
                !manuallyPausedVideos.has(video) &&
                settings.hoverVideoPlayback &&
                !document.hidden
            ) {
                play(true);
                return;
            }

            finishRequest();
            console.warn('[EnhancedX] Could not start video:', error);
        };

        play();
        return true;
    }

    function observeVideo(video) {
        if (observedVideos.has(video)) {
            return;
        }

        observedVideos.add(video);
        video.addEventListener('play', () => {
            if (!videoPlayPending.has(video)) {
                manuallyPausedVideos.delete(video);
            }
        });
        video.addEventListener('playing', () => {
            if (!videoPlayPending.has(video)) {
                manuallyPausedVideos.delete(video);
            }
        });
        video.addEventListener('pause', () => {
            if (programmaticPauseRequests.has(video)) {
                programmaticPauseRequests.delete(video);
                return;
            }
            videoPlayRequests.delete(video);
            videoPlayPending.delete(video);
            audioStartRequested.delete(video);
            manuallyPausedVideos.add(video);
            resumeEligibleVideos.delete(video);
            resumeOnForeground.delete(video);
        });
        if (videoObserver) {
            videoObserver.observe(video);
        }
    }

    function getVideoAtPointer(article, x, y) {
        const element = document.elementFromPoint(x, y);
        if (!element || !article.contains(element)) {
            return null;
        }

        const directVideo = element.closest('video');
        if (directVideo && article.contains(directVideo)) {
            return directVideo;
        }

        const player = element.closest('[data-testid="videoPlayer"]');
        const videos = getVideos(article).filter((video) => {
            if (
                player &&
                video.closest('[data-testid="videoPlayer"]') !== player
            ) {
                return false;
            }

            const bounds = video.getBoundingClientRect();
            return bounds.width > 0 &&
                bounds.height > 0 &&
                x >= bounds.left &&
                x <= bounds.right &&
                y >= bounds.top &&
                y <= bounds.bottom;
        });

        return videos.length === 1 ? videos[0] : null;
    }

    function startArticleVideos(article, pointerX, pointerY) {
        const canStart = settings.hoverVideoPlayback &&
            !document.hidden &&
            pointerY < window.innerHeight - AUTOPLAY_SAFE_ZONE_HEIGHT;
        const video = canStart
            ? getVideoAtPointer(article, pointerX, pointerY)
            : null;
        if (hoveredPlaybackVideo && hoveredPlaybackVideo !== video) {
            stopArticlePlayback(videoArticles.get(hoveredPlaybackVideo));
        }

        hoveredPlaybackVideo = video;
        if (video && !isGifVideo(video) && isOutsideAutoplaySafeZone(video)) {
            startHoveredVideo(video, article);
        }
    }

    function startHoveredVideo(video, article) {
        const pointerX = lastPointerPosition?.x;
        const pointerY = lastPointerPosition?.y;
        if (
            !settings.hoverVideoPlayback ||
            document.hidden ||
            !Number.isFinite(pointerX) ||
            !Number.isFinite(pointerY) ||
            pointerY >= window.innerHeight - AUTOPLAY_SAFE_ZONE_HEIGHT ||
            getVideoAtPointer(article, pointerX, pointerY) !== video ||
            !isOutsideAutoplaySafeZone(video)
        ) {
            return;
        }

        if (startVideoWithAudio(video)) {
            resumeEligibleVideos.add(video);
        }
    }

    function enableArticlePlayback(article) {
        if (articleHoverTargets.has(article)) {
            return;
        }

        articleHoverTargets.add(article);
        article.addEventListener('mouseenter', (event) => {
            startArticleVideos(article, event.clientX, event.clientY);
        });
        article.addEventListener('mouseleave', () => {
            stopArticlePlayback(article);
            if (
                hoveredPlaybackVideo &&
                videoArticles.get(hoveredPlaybackVideo) === article
            ) {
                hoveredPlaybackVideo = null;
            }
        });
    }

    function cancelVideoPlayback(video) {
        videoPlayRequests.delete(video);
        videoPlayPending.delete(video);
        audioStartRequested.delete(video);

        if (!video.paused) {
            programmaticPauseRequests.add(video);
            video.pause();
        }
    }

    function stopArticlePlayback(article) {
        if (!article) {
            return;
        }

        for (const video of getVideos(article)) {
            if (!resumeEligibleVideos.has(video)) {
                continue;
            }

            resumeEligibleVideos.delete(video);
            resumeOnForeground.delete(video);
            cancelVideoPlayback(video);
        }
        if (
            hoveredPlaybackVideo &&
            videoArticles.get(hoveredPlaybackVideo) === article
        ) {
            hoveredPlaybackVideo = null;
        }
    }

    function stopHoverPlayback() {
        for (const video of managedVideos) {
            if (!resumeEligibleVideos.has(video)) {
                continue;
            }

            resumeEligibleVideos.delete(video);
            resumeOnForeground.delete(video);
            cancelVideoPlayback(video);
        }
    }

    function configureVideo(video, article) {
        videoArticles.set(video, article);
        managedVideos.add(video);
        observeVideo(video);

        if (isGifVideo(video)) {
            video.autoplay = true;
            video.loop = true;
            video.muted = true;
            video.setAttribute('autoplay', '');
            video.setAttribute('loop', '');
            if (video.paused && !manuallyPausedVideos.has(video)) {
                try {
                    Promise.resolve(video.play()).catch((error) => {
                        if (error.name !== 'AbortError') {
                            console.warn(
                                '[EnhancedX] Could not autoplay GIF:',
                                error
                            );
                        }
                    });
                } catch (error) {
                    if (error.name !== 'AbortError') {
                        console.warn(
                            '[EnhancedX] Could not autoplay GIF:',
                            error
                        );
                    }
                }
            }
            return;
        }

        if (configuredVideos.has(video)) {
            startHoveredVideo(video, article);
            return;
        }

        configuredVideos.add(video);
        const nativeAutoplay = video.autoplay || video.hasAttribute('autoplay');
        video.autoplay = false;
        video.removeAttribute('autoplay');

        startHoveredVideo(video, article);
        if (
            nativeAutoplay &&
            video.paused === false &&
            !resumeEligibleVideos.has(video)
        ) {
            programmaticPauseRequests.add(video);
            video.pause();
        }
    }

    function onVisibilityChange() {
        if (document.hidden) {
            for (const video of managedVideos) {
                if (
                    !video.isConnected ||
                    isGifVideo(video) ||
                    !resumeEligibleVideos.has(video)
                ) {
                    continue;
                }

                if (!video.paused || videoPlayPending.has(video)) {
                    resumeOnForeground.add(video);
                    cancelVideoPlayback(video);
                }
            }
            return;
        }

        for (const video of managedVideos) {
            if (!video.isConnected || isGifVideo(video)) {
                continue;
            }

            const article = videoArticles.get(video);
            const shouldResume = resumeOnForeground.has(video);
            resumeOnForeground.delete(video);
            if (
                shouldResume &&
                article &&
                settings.hoverVideoPlayback &&
                lastPointerPosition &&
                getVideoAtPointer(
                    article,
                    lastPointerPosition.x,
                    lastPointerPosition.y
                ) === video &&
                isOutsideAutoplaySafeZone(video)
            ) {
                startVideoWithAudio(video);
            }
        }
    }

    function setButtonLoading(button, loading, idleIcon = DOWNLOAD_ICON) {
        button.disabled = loading;
        button.dataset.loading = String(loading);
        button.innerHTML = loading ? LOADING_ICON : idleIcon;
    }

    function createAbortError() {
        const error = new Error('Операция отменена.');
        error.name = 'AbortError';
        return error;
    }

    function throwIfAborted(signal) {
        if (signal?.aborted) {
            throw createAbortError();
        }
    }

    function setScreenshotOperation(button, controller) {
        screenshotOperations.set(button, controller);
        button.disabled = false;
        button.dataset.loading = 'true';
        button.dataset.copied = 'false';
        button.setAttribute('aria-busy', 'true');
        button.setAttribute('aria-label', 'Отменить создание MP4 или скриншота');
        button.title = 'Отменить';
        button.innerHTML = SCREENSHOT_CANCEL_ICON;
    }

    function finishScreenshotOperation(button, controller) {
        if (screenshotOperations.get(button) === controller) {
            screenshotOperations.delete(button);
            button.disabled = false;
            button.dataset.loading = 'false';
            button.removeAttribute('aria-busy');
            button.innerHTML = SCREENSHOT_ICON;
            const hasVideo = Boolean(button.closest('article')?.querySelector('video'));
            const label = hasVideo
                ? 'Сохранить публикацию в MP4'
                : 'Скопировать скриншот поста';
            button.setAttribute('aria-label', label);
            button.title = label;
        }
    }

    function request(url, signal) {
        return new Promise((resolve, reject) => {
            let requestHandle;
            let finished = false;
            const cleanup = () => {
                signal?.removeEventListener('abort', onAbort);
            };
            const finish = (callback, value) => {
                if (finished) {
                    return;
                }
                finished = true;
                cleanup();
                callback(value);
            };
            const onAbort = () => {
                requestHandle?.abort();
                finish(reject, createAbortError());
            };
            if (signal?.aborted) {
                reject(createAbortError());
                return;
            }
            signal?.addEventListener('abort', onAbort, { once: true });

            requestHandle = GM_xmlhttpRequest({
                method: 'GET',
                url,
                timeout: 15000,

                onload: (response) => {
                    if (response.status >= 200 && response.status < 300) {
                        finish(resolve, response.responseText);
                    } else {
                        finish(reject, new Error(`HTTP ${response.status}`));
                    }
                },

                onerror: () => {
                    finish(reject, new Error('Network error'));
                },

                ontimeout: () => {
                    finish(reject, new Error('Request timeout'));
                },

                onabort: () => finish(reject, createAbortError())
            });
            if (signal?.aborted) {
                onAbort();
            }
        });
    }

    function requestBlob(url, signal) {
        return new Promise((resolve, reject) => {
            let requestHandle;
            let finished = false;
            const cleanup = () => {
                signal?.removeEventListener('abort', onAbort);
            };
            const finish = (callback, value) => {
                if (finished) {
                    return;
                }
                finished = true;
                cleanup();
                callback(value);
            };
            const onAbort = () => {
                requestHandle?.abort();
                finish(reject, createAbortError());
            };
            if (signal?.aborted) {
                reject(createAbortError());
                return;
            }
            signal?.addEventListener('abort', onAbort, { once: true });

            requestHandle = GM_xmlhttpRequest({
                method: 'GET',
                url,
                responseType: 'blob',
                timeout: 60000,

                onload: (response) => {
                    if (response.status < 200 || response.status >= 300) {
                        finish(reject, new Error(`HTTP ${response.status}`));
                        return;
                    }

                    if (!(response.response instanceof Blob)) {
                        finish(reject, new Error('Video response was not a Blob'));
                        return;
                    }

                    finish(resolve, response.response);
                },

                onerror: () => finish(reject, new Error('Video download failed')),
                ontimeout: () => finish(reject, new Error('Video download timed out')),
                onabort: () => finish(reject, createAbortError())
            });
            if (signal?.aborted) {
                onAbort();
            }
        });
    }

    function imageBlobAsPng(blob) {
        return createImageBitmap(blob).then((bitmap) => {
            const canvas = document.createElement('canvas');
            canvas.width = bitmap.width;
            canvas.height = bitmap.height;
            const context = canvas.getContext('2d');

            if (!context) {
                bitmap.close();
                throw new Error('Не удалось обработать изображение.');
            }
            context.drawImage(bitmap, 0, 0);
            bitmap.close();

            return new Promise((resolve, reject) => {
                canvas.toBlob((pngBlob) => {
                    if (pngBlob) {
                        resolve(pngBlob);
                    } else {
                        reject(new Error('Не удалось подготовить PNG для буфера.'));
                    }
                }, 'image/png');
            });
        });
    }

    async function copyImageToClipboard(image, button) {
        button.disabled = true;
        button.dataset.loading = 'true';
        button.innerHTML = LOADING_ICON;

        try {
            if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
                throw new Error('Буфер обмена изображениями не поддерживается этим браузером.');
            }

            const pngBlob = requestPostImageBlob(image)
                .then(imageBlobAsPng);
            await navigator.clipboard.write([
                new ClipboardItem({ 'image/png': pngBlob })
            ]);

            button.disabled = false;
            button.dataset.loading = 'false';
            button.dataset.copied = 'true';
            button.innerHTML = COPIED_ICON;
            window.setTimeout(() => {
                if (button.isConnected) {
                    button.dataset.copied = 'false';
                    button.innerHTML = COPY_ICON;
                }
            }, 1200);
        } catch (error) {
            console.error('[EnhancedX] Image clipboard error:', error);
            button.disabled = false;
            button.dataset.loading = 'false';
            button.innerHTML = COPY_ICON;
            alert(`Не удалось скопировать изображение: ${error.message}`);
        }
    }

    function getRgb(color) {
        const values = color.match(/[\d.]+/g);
        return values && values.length >= 3
            ? values.slice(0, 3).map(Number)
            : null;
    }

    function getLuminance(rgb) {
        return (
            rgb[0] * 0.2126 +
            rgb[1] * 0.7152 +
            rgb[2] * 0.0722
        ) / 255;
    }

    function getScreenshotBackgroundColor(element) {
        for (
            let ancestor = element;
            ancestor;
            ancestor = ancestor.parentElement
        ) {
            const color = normalizeScreenshotCssColors(
                getComputedStyle(ancestor).backgroundColor
            );
            const channels = color.match(/[\d.]+/g);
            const alpha = channels?.length > 3
                ? Number(channels[3])
                : color === 'transparent'
                    ? 0
                    : 1;
            if (alpha > 0) {
                return color;
            }
        }
        return '#ffffff';
    }

    function screenshotColorToRgba(value) {
        const cached = screenshotColorCache.get(value);
        if (cached) {
            return cached;
        }

        if (!screenshotColorContext) {
            const canvas = document.createElement('canvas');
            canvas.width = 1;
            canvas.height = 1;
            screenshotColorContext = canvas.getContext('2d', {
                willReadFrequently: true
            });
        }
        if (!screenshotColorContext) {
            throw new Error('Не удалось создать контекст для преобразования цвета.');
        }
        if (globalThis.CSS?.supports && !CSS.supports('color', value)) {
            throw new Error(`Браузер не распознал цвет скриншота: ${value}`);
        }

        const context = screenshotColorContext;
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = 'rgba(0, 0, 0, 0)';
        context.fillStyle = value;
        context.fillRect(0, 0, 1, 1);
        const [red, green, blue, alphaByte] =
            context.getImageData(0, 0, 1, 1).data;
        const alpha = Number((alphaByte / 255).toFixed(3));
        const rgba = alpha === 1
            ? `rgb(${red}, ${green}, ${blue})`
            : `rgba(${red}, ${green}, ${blue}, ${alpha})`;

        if (screenshotColorCache.size >= 256) {
            screenshotColorCache.clear();
        }
        screenshotColorCache.set(value, rgba);
        return rgba;
    }

    function normalizeScreenshotCssColors(value) {
        let normalized = value.replace(
            /((?:linear|radial|conic)-gradient\()([^,]*?)\s+in\s+(?:oklab|oklch|lab|lch)\s*,/gi,
            (_match, gradientStart, gradientPrefix) =>
                `${gradientStart}${gradientPrefix.trim()}` +
                `${gradientPrefix.trim() ? ',' : ''}`
        );
        const colorFunction = /\b(?:oklab|oklch|lab|lch|color-mix|color)\(/gi;
        let match = colorFunction.exec(normalized);
        while (match) {
            const offset = match.index;
            const openParen = offset + match[0].length - 1;
            let depth = 0;
            let end = openParen;
            for (; end < normalized.length; end += 1) {
                if (normalized[end] === '(') {
                    depth += 1;
                } else if (normalized[end] === ')') {
                    depth -= 1;
                    if (depth === 0) {
                        break;
                    }
                }
            }
            if (depth !== 0) {
                throw new Error('Некорректная CSS-функция цвета в скриншоте.');
            }
            const replacement = screenshotColorToRgba(
                normalized.slice(offset, end + 1)
            );
            normalized = normalized.slice(0, offset) +
                replacement +
                normalized.slice(end + 1);
            colorFunction.lastIndex = offset + replacement.length;
            match = colorFunction.exec(normalized);
        }
        return normalized;
    }

    function hasColoredAncestor(element, root) {
        for (
            let ancestor = element === root ? root : element.parentElement;
            ancestor;
            ancestor = ancestor.parentElement
        ) {
            const background = getComputedStyle(ancestor).backgroundColor;
            const rgb = getRgb(background);
            const channels = background.match(/[\d.]+/g);
            const alpha = channels?.length > 3
                ? Number(channels[3])
                : 1;
            if (
                rgb &&
                alpha > 0 &&
                Math.max(...rgb) - Math.min(...rgb) > 50 &&
                getLuminance(rgb) < 0.65
            ) {
                return true;
            }
            if (ancestor === root) {
                break;
            }
        }

        return false;
    }

    function inlineScreenshotThemeStyles(source, target, theme, root) {
        const computed = getComputedStyle(source);
        const style = target.style;

        for (let index = 0; index < computed.length; index += 1) {
            const property = computed[index];
            if (property.startsWith('--')) {
                continue;
            }
            let value = normalizeScreenshotCssColors(
                computed.getPropertyValue(property)
            );
            let themeOverride = false;

            if (property === 'background-color' && theme !== 'site') {
                const rgb = getRgb(value);
                const channels = value.match(/[\d.]+/g);
                const alpha = channels?.length > 3
                    ? Number(channels[3])
                    : 1;
                if (rgb && alpha > 0 && Math.max(...rgb) - Math.min(...rgb) < 55) {
                    const luminance = getLuminance(rgb);
                    const shouldLighten =
                        theme === 'light' && luminance < 0.48;
                    const shouldDarken =
                        theme === 'dark' && luminance > 0.42;
                    if (shouldLighten || shouldDarken) {
                        const color = theme === 'light'
                            ? source === source.ownerDocument.documentElement
                                ? [255, 255, 255]
                                : [247, 249, 249]
                            : source === source.ownerDocument.documentElement
                                ? [0, 0, 0]
                                : [22, 24, 28];
                        value = alpha < 1
                            ? `rgba(${color.join(', ')}, ${alpha})`
                            : `rgb(${color.join(', ')})`;
                        themeOverride = true;
                    }
                }
            } else if (
                property === 'background-image' &&
                theme === 'dark' &&
                /(?:linear|radial|conic)-gradient\(/i.test(value)
            ) {
                value = 'none';
                themeOverride = true;
            } else if (property === 'color' && theme !== 'site') {
                const rgb = getRgb(value);
                if (rgb && !hasColoredAncestor(source, root)) {
                    const luminance = getLuminance(rgb);
                    if (theme === 'light' && luminance > 0.88) {
                        value = '#0f1419';
                        themeOverride = true;
                    } else if (theme === 'light' &&
                        luminance > 0.28 &&
                        luminance < 0.62 &&
                        Math.max(...rgb) - Math.min(...rgb) < 50
                    ) {
                        value = '#536471';
                        themeOverride = true;
                    } else if (theme === 'dark' && luminance < 0.18) {
                        value = '#e7e9ea';
                        themeOverride = true;
                    } else if (
                        theme === 'dark' &&
                        luminance >= 0.18 &&
                        luminance < 0.48 &&
                        Math.max(...rgb) - Math.min(...rgb) < 50
                    ) {
                        value = '#71767b';
                        themeOverride = true;
                    }
                }
            } else if (
                theme !== 'site' &&
                property.startsWith('border') &&
                property.endsWith('color')
            ) {
                const rgb = getRgb(value);
                if (rgb) {
                    value = theme === 'light'
                        ? '#cfd9de'
                        : '#2f3336';
                    themeOverride = true;
                }
            } else if (property === 'color-scheme' && theme !== 'site') {
                value = theme;
                themeOverride = true;
            }

            style.setProperty(
                property,
                value,
                themeOverride
                    ? 'important'
                    : computed.getPropertyPriority(property)
            );
        }

        if (source.matches(':focus, :focus-visible')) {
            style.setProperty('outline', 'none', 'important');
            style.setProperty('box-shadow', 'none', 'important');
        }
    }

    function shouldHideScreenshotControl(control) {
        const label = [
            control.textContent,
            control.getAttribute('aria-label'),
            control.getAttribute('title'),
            control.getAttribute('data-testid'),
            ...Array.from(control.querySelectorAll('svg[data-icon]'))
                .map((icon) => icon.getAttribute('data-icon'))
        ].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
        const originalLanguage = /(?:язык оригинала|original language|source language)/i
            .test(label);
        if (originalLanguage) {
            return false;
        }
        return /bookmark|закладк|view quotes|просмотр цитат|показать цитаты|trending|актуально|show translation|translate post|показать перевод|перевести/i
            .test(label);
    }

    function isHiddenScreenshotControlNode(element) {
        for (
            let control = element.closest('button, [role="button"]');
            control;
            control = control.parentElement?.closest(
                'button, [role="button"]'
            ) || null
        ) {
            if (shouldHideScreenshotControl(control)) {
                return true;
            }
        }
        return false;
    }

    function hideScreenshotControls(root) {
        for (const control of root.querySelectorAll(
            'button, [role="button"]'
        )) {
            if (shouldHideScreenshotControl(control)) {
                control.remove();
            }
        }
    }

    function preserveScreenshotAuthorText(sourceRoot, targetRoot, username) {
        if (!username) {
            return;
        }

        const profilePath = `/${username}`.toLowerCase();
        const sourceLinks = Array.from(sourceRoot.querySelectorAll('a[href]'));
        const targetLinks = Array.from(targetRoot.querySelectorAll('a[href]'));
        sourceLinks.forEach((sourceLink, index) => {
            let url;
            try {
                url = new URL(sourceLink.href, location.origin);
            } catch {
                return;
            }
            if (
                url.hostname !== 'x.com' &&
                url.hostname !== 'twitter.com'
            ) {
                return;
            }
            if (url.pathname.replace(/\/+$/, '').toLowerCase() !== profilePath) {
                return;
            }

            const targetLink = targetLinks[index];
            if (!targetLink) {
                return;
            }
            for (const element of [
                targetLink,
                ...targetLink.querySelectorAll('span, div')
            ]) {
                element.style.setProperty('max-width', 'none', 'important');
                element.style.setProperty('min-width', 'max-content', 'important');
                element.style.setProperty('overflow', 'visible', 'important');
                element.style.setProperty('text-overflow', 'clip', 'important');
                element.style.setProperty('white-space', 'nowrap', 'important');
                element.style.setProperty('-webkit-line-clamp', 'unset', 'important');
                element.style.setProperty('-webkit-box-orient', 'initial', 'important');
            }
        });
    }

    function getScreenshotPseudoColorStyles(sourceNodes, targetNodes) {
        const style = document.createElement('style');
        const rules = [];
        const unsupportedColor = /(?:oklab|oklch|lab|lch|color-mix|color)\(|\bin\s+(?:oklab|oklch|lab|lch)\b/i;

        sourceNodes.forEach((source, index) => {
            const target = targetNodes[index];
            for (const pseudo of ['::before', '::after']) {
                const computed = getComputedStyle(source, pseudo);
                const content = computed.content;
                if (!content || content === 'none' || content === 'normal') {
                    continue;
                }

                const declarations = [];
                for (let propertyIndex = 0; propertyIndex < computed.length; propertyIndex += 1) {
                    const property = computed[propertyIndex];
                    if (property.startsWith('--')) {
                        continue;
                    }
                    const value = computed.getPropertyValue(property);
                    if (unsupportedColor.test(value)) {
                        declarations.push(
                            `${property}:${normalizeScreenshotCssColors(value)} !important`
                        );
                    }
                }

                if (declarations.length) {
                    target.setAttribute('data-tm-screenshot-pseudo', String(index));
                    rules.push(
                        `[data-tm-screenshot-pseudo="${index}"]${pseudo}{` +
                        `${declarations.join(';')}}`
                    );
                }
            }
        });

        style.textContent = rules.join('\n');
        return style;
    }

    function isOurControl(element) {
        return element.matches(
            `.${BUTTON_CLASS}, .${COPY_BUTTON_CLASS}, .${SCREENSHOT_BUTTON_CLASS}, ` +
            `.${SCREENSHOT_QUEUE_BUTTON_CLASS}`
        ) || Boolean(element.closest(
            `.${BUTTON_CLASS}, .${COPY_BUTTON_CLASS}, .${SCREENSHOT_BUTTON_CLASS}, ` +
            `.${SCREENSHOT_QUEUE_BUTTON_CLASS}`
        ));
    }

    function getRenderableNodes(root) {
        return [root, ...root.querySelectorAll('*')];
    }

    function addScreenshotLayoutDebug(root, originalRoot) {
        if (!settings.screenshotLayoutDebug) {
            return;
        }

        const rootRect = root.getBoundingClientRect();
        const overlay = document.createElement('div');
        overlay.className = 'tm-x-screenshot-layout-debug';
        if (getComputedStyle(root).position === 'static') {
            root.style.setProperty('position', 'relative', 'important');
        }
        overlay.style.cssText = [
            'position:absolute',
            'left:0',
            'top:0',
            `width:${rootRect.width}px`,
            `height:${rootRect.height}px`,
            'pointer-events:none',
            'z-index:2147483647',
            'overflow:visible'
        ].join(';');

        const nodes = getRenderableNodes(root);
        const originalNodes = getRenderableNodes(originalRoot);
        nodes.forEach((node, index) => {
            const originalNode = originalNodes[index];
            if (!originalNode || node === root) {
                return;
            }

            const rect = node.getBoundingClientRect();
            if (!rect.width || !rect.height) {
                return;
            }

            const computed = getComputedStyle(originalNode);
            const box = document.createElement('div');
            const hue = (index * 47) % 360;
            const margins = [
                Number.parseFloat(computed.marginLeft) || 0,
                Number.parseFloat(computed.marginTop) || 0,
                Number.parseFloat(computed.marginRight) || 0,
                Number.parseFloat(computed.marginBottom) || 0
            ];
            const marginBox = document.createElement('div');
            marginBox.style.cssText = [
                'position:absolute',
                `left:${-margins[0]}px`,
                `top:${-margins[1]}px`,
                `width:${rect.width + margins[0] + margins[2]}px`,
                `height:${rect.height + margins[1] + margins[3]}px`,
                'border:1px dashed rgba(255, 170, 0, 0.7)',
                'box-sizing:border-box',
                'pointer-events:none'
            ].join(';');
            box.style.cssText = [
                'position:absolute',
                `left:${rect.left - rootRect.left}px`,
                `top:${rect.top - rootRect.top}px`,
                `width:${rect.width}px`,
                `height:${rect.height}px`,
                `border:1px solid hsla(${hue}, 100%, 55%, 0.7)`,
                `background:hsla(${hue}, 100%, 55%, 0.08)`,
                'box-sizing:border-box',
                'pointer-events:none',
                'overflow:visible'
            ].join(';');
            box.appendChild(marginBox);

            overlay.appendChild(box);
        });

        root.appendChild(overlay);
    }

    function toDataUrl(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(
                new Error('Не удалось прочитать содержимое изображения.')
            );
            reader.readAsDataURL(blob);
        });
    }

    async function toSafeRasterDataUrl(blob) {
        const sourceUrl = await toDataUrl(blob);
        const image = new Image();
        await new Promise((resolve, reject) => {
            image.onload = resolve;
            image.onerror = () => reject(
                new Error('The embedded image could not be decoded.')
            );
            image.src = sourceUrl;
        });

        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        if (!context) {
            throw new Error('Could not create resource conversion canvas');
        }

        context.drawImage(image, 0, 0);
        return canvas.toDataURL('image/png');
    }

    async function getScreenshotImageBlob(url, signal) {
        throwIfAborted(signal);
        const parsedUrl = new URL(url, document.baseURI);
        if (parsedUrl.protocol === 'data:' || parsedUrl.protocol === 'blob:') {
            const response = await fetch(parsedUrl.href, { signal });
            throwIfAborted(signal);
            if (!response.ok) {
                throw new Error(`Не удалось загрузить изображение: ${response.status}`);
            }
            return response.blob();
        }

        if (
            parsedUrl.hostname === 'pbs.twimg.com' ||
            parsedUrl.hostname === 'video.twimg.com' ||
            parsedUrl.hostname === 'abs.twimg.com' ||
            parsedUrl.hostname === 'abs-0.twimg.com' ||
            parsedUrl.hostname === 'ton.twimg.com'
        ) {
            return requestBlob(parsedUrl.href, signal);
        }

        const response = await fetch(parsedUrl.href, {
            credentials: parsedUrl.origin === location.origin
                ? 'include'
                : 'omit',
            signal
        });
        throwIfAborted(signal);
        if (!response.ok) {
            throw new Error(`Не удалось загрузить изображение: ${response.status}`);
        }
        return response.blob();
    }

    async function embedScreenshotImages(sourceRoot, targetRoot, signal) {
        const sourceImages = Array.from(sourceRoot.querySelectorAll('img'))
            .filter((image) => !isOurControl(image));
        const targetImages = Array.from(targetRoot.querySelectorAll('img'))
            .filter((image) => !isOurControl(image));
        const cache = new Map();

        await Promise.all(targetImages.map(async (image, index) => {
            throwIfAborted(signal);
            const source = sourceImages[index];
            const url = source?.currentSrc || source?.src;
            if (!url) {
                throw new Error('У изображения в посте отсутствует источник.');
            }

            if (!cache.has(url)) {
                cache.set(
                    url,
                    getScreenshotImageBlob(url, signal).then(toDataUrl)
                );
            }
            const rasterDataUrl = await cache.get(url);
            throwIfAborted(signal);
            image.src = rasterDataUrl;
            image.removeAttribute('srcset');
            image.removeAttribute('sizes');
            image.removeAttribute('crossorigin');
        }));

        await Promise.all(targetImages.map((image) =>
            typeof image.decode === 'function'
                ? image.decode()
                : Promise.resolve()
        ));
        throwIfAborted(signal);
    }

    function placeScreenshotAvatars(sourceRoot, targetRoot, bounds) {
        if (getComputedStyle(targetRoot).position === 'static') {
            targetRoot.style.setProperty('position', 'relative', 'important');
        }
        const avatarSelector =
            '.x-avatar, [data-post-avatar="true"], [data-testid="Tweet-User-Avatar"]';
        const isProfileAvatar = (avatar) => {
            const image = avatar.querySelector('img');
            return Boolean(
                image &&
                (/\/profile_images\//i.test(image.currentSrc || image.src) ||
                    /^@/.test(image.alt))
            );
        };
        const sourceAvatars = Array.from(
            sourceRoot.querySelectorAll(avatarSelector)
        ).filter(isProfileAvatar);
        const targetAvatars = Array.from(
            targetRoot.querySelectorAll(avatarSelector)
        ).filter(isProfileAvatar);

        sourceAvatars.forEach((sourceAvatar, index) => {
            const targetAvatar = targetAvatars[index];
            const sourceImage = sourceAvatar.querySelector('img');
            const image = targetAvatar?.querySelector('img');
            if (!targetAvatar || !sourceImage || !image) {
                return;
            }

            const sourceBox = sourceImage.parentElement || sourceAvatar;
            const sourceRect = sourceBox.getBoundingClientRect();
            if (!sourceRect.width || !sourceRect.height || !image.src) {
                return;
            }

            image.style.setProperty('visibility', 'hidden', 'important');
            const overlay = document.createElement('div');
            const boxStyle = getComputedStyle(sourceBox);
            const sourceAvatarStyle = getComputedStyle(sourceAvatar);
            const borderRadius = boxStyle.borderRadius !== '0px'
                ? boxStyle.borderRadius
                : sourceAvatarStyle.borderRadius;
            overlay.style.cssText = [
                'position:absolute',
                `left:${sourceRect.left - bounds.left}px`,
                `top:${sourceRect.top - bounds.top}px`,
                `width:${sourceRect.width}px`,
                `height:${sourceRect.height}px`,
                'overflow:hidden',
                `border-radius:${borderRadius}`,
                'pointer-events:none',
                'z-index:2147483647'
            ].join(';');

            const overlayImage = document.createElement('img');
            overlayImage.src = image.src;
            overlayImage.alt = '';
            overlayImage.style.cssText = [
                'display:block',
                'width:100%',
                'height:100%',
                'object-fit:cover',
                `object-position:${getComputedStyle(sourceImage).objectPosition}`,
                'border:0',
                'margin:0',
                'padding:0'
            ].join(';');
            overlay.appendChild(overlayImage);
            targetRoot.appendChild(overlay);
        });
    }

    function inlineScreenshotSvgSymbols(root) {
        for (const use of root.querySelectorAll('svg use')) {
            const href = use.getAttribute('href') ||
                use.getAttribute('xlink:href');
            if (!href?.startsWith('#')) {
                continue;
            }

            const symbol = document.getElementById(href.slice(1));
            const svg = use.closest('svg');
            if (!symbol || !svg) {
                continue;
            }

            const group = document.createElementNS(
                'http://www.w3.org/2000/svg',
                'g'
            );
            for (const attribute of Array.from(use.attributes)) {
                if (attribute.name !== 'href' && attribute.name !== 'xlink:href') {
                    group.setAttribute(attribute.name, attribute.value);
                }
            }
            const symbolChildren = symbol.localName === 'symbol'
                ? symbol.childNodes
                : [symbol];
            for (const child of symbolChildren) {
                group.appendChild(child.cloneNode(true));
            }
            if (
                symbol.hasAttribute('viewBox') &&
                !svg.hasAttribute('viewBox')
            ) {
                svg.setAttribute('viewBox', symbol.getAttribute('viewBox'));
            }
            use.replaceWith(group);
        }
    }

    async function embedScreenshotResources(root, signal) {
        root.querySelectorAll(
            'link[rel="stylesheet"], picture source, source, track, iframe, object, embed'
        ).forEach((element) => element.remove());
        root.querySelectorAll('[srcset], [imagesrcset]').forEach((element) => {
            element.removeAttribute('srcset');
            element.removeAttribute('imagesrcset');
        });

        const elements = getRenderableNodes(root);
        const resourceCache = new Map();
        const embedUrl = async (rawUrl) => {
            throwIfAborted(signal);
            const url = new URL(rawUrl, document.baseURI);
            if (rawUrl.trim().startsWith('#') || url.protocol === 'data:') {
                return rawUrl;
            }

            if (!resourceCache.has(url.href)) {
                resourceCache.set(
                    url.href,
                    getScreenshotImageBlob(url.href, signal).then(toSafeRasterDataUrl)
                );
            }
            const result = await resourceCache.get(url.href);
            throwIfAborted(signal);
            return result;
        };

        await Promise.all(elements.map(async (element) => {
            for (let index = 0; index < element.style.length; index += 1) {
                const property = element.style[index];
                const value = element.style.getPropertyValue(property);
                if (!value.includes('url(')) {
                    continue;
                }

                const matches = [...value.matchAll(/url\((["']?)(.*?)\1\)/g)];
                let replacement = value;
                for (const match of matches) {
                    try {
                        const dataUrl = await embedUrl(match[2]);
                        replacement = replacement.replace(
                            match[0],
                            `url("${dataUrl}")`
                        );
                    } catch (error) {
                        if (error.name === 'AbortError') {
                            throw error;
                        }
                        console.warn(
                            '[EnhancedX] Could not embed a CSS resource:',
                            match[2],
                            error
                        );
                        replacement = replacement.replace(match[0], 'none');
                    }
                }
                element.style.setProperty(property, replacement);
            }

            if (element instanceof SVGElement) {
                for (const attributeName of ['href', 'xlink:href']) {
                    const href = element.getAttribute(attributeName);
                    if (!href || href.startsWith('#') || href.startsWith('data:')) {
                        continue;
                    }

                    try {
                        const parsedHref = new URL(href, document.baseURI);
                        const fragment = parsedHref.hash;
                        if (
                            element.localName === 'use' &&
                            fragment &&
                            parsedHref.protocol !== 'data:'
                        ) {
                            const source = await request(
                                `${parsedHref.origin}${parsedHref.pathname}${parsedHref.search}`,
                                signal
                            );
                            const dataUrl =
                                `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
                            element.setAttribute(
                                attributeName,
                                `${dataUrl}${fragment}`
                            );
                        } else {
                            element.setAttribute(
                                attributeName,
                                await embedUrl(href)
                            );
                        }
                    } catch (error) {
                        if (error.name === 'AbortError') {
                            throw error;
                        }
                        console.warn(
                            '[EnhancedX] Could not embed an SVG resource:',
                            href,
                            error
                        );
                    }
                }
            }

            for (const attribute of Array.from(element.attributes)) {
                if (!attribute.value.includes('url(')) {
                    continue;
                }

                const matches = [...attribute.value.matchAll(
                    /url\((["']?)(.*?)\1\)/g
                )];
                let replacement = attribute.value;
                for (const match of matches) {
                    try {
                        const dataUrl = await embedUrl(match[2]);
                        replacement = replacement.replace(
                            match[0],
                            `url("${dataUrl}")`
                        );
                    } catch (error) {
                        if (error.name === 'AbortError') {
                            throw error;
                        }
                        console.warn(
                            '[EnhancedX] Could not embed an attribute resource:',
                            match[2],
                            error
                        );
                        replacement = replacement.replace(match[0], 'none');
                    }
                }
                element.setAttribute(attribute.name, replacement);
            }
        }));

        assertNoExternalScreenshotResources(root);
        throwIfAborted(signal);
    }

    function assertNoExternalScreenshotResources(root) {
        const externalUrls = [];
        const externalUrlPattern = /url\((["']?)(.*?)\1\)/gi;
        for (const element of getRenderableNodes(root)) {
            for (const attribute of Array.from(element.attributes)) {
                const name = attribute.name.toLowerCase();
                const isResourceAttribute =
                    ['src', 'poster'].includes(name) ||
                    (
                        ['href', 'xlink:href'].includes(name) &&
                        element instanceof SVGElement
                    );
                if (
                    isResourceAttribute &&
                    attribute.value &&
                    !attribute.value.startsWith('data:') &&
                    !attribute.value.startsWith('#')
                ) {
                    externalUrls.push(
                        `${element.tagName.toLowerCase()}.${attribute.name}=${attribute.value.slice(0, 120)}`
                    );
                }
            }

            const inlineStyles = element.getAttribute('style') || '';
            for (const match of inlineStyles.matchAll(externalUrlPattern)) {
                const url = match[2].trim();
                if (!url.startsWith('data:') && !url.startsWith('#')) {
                    externalUrls.push(
                        `${element.tagName.toLowerCase()}.style=${url.slice(0, 120)}`
                    );
                }
            }

            for (const attribute of Array.from(element.attributes)) {
                if (attribute.name.toLowerCase() === 'style') {
                    continue;
                }
                for (const match of attribute.value.matchAll(externalUrlPattern)) {
                    const url = match[2].trim();
                    if (!url.startsWith('data:') && !url.startsWith('#')) {
                        externalUrls.push(
                            `${element.tagName.toLowerCase()}.${attribute.name}=${url.slice(0, 120)}`
                        );
                    }
                }
            }
        }

        if (externalUrls.length) {
            throw new Error(
                `Screenshot still contains external resources: ${externalUrls.join('; ')}`
            );
        }
    }

    function replaceVideoWithFrame(sourceVideo, targetVideo, frameUrl) {
        try {
            const frame = document.createElement('div');
            frame.style.cssText = targetVideo.style.cssText;
            frame.style.backgroundImage = `url("${frameUrl}")`;
            frame.style.backgroundPosition = 'center';
            frame.style.backgroundRepeat = 'no-repeat';
            frame.style.backgroundSize =
                getComputedStyle(sourceVideo).objectFit === 'contain'
                    ? 'contain'
                    : 'cover';
            targetVideo.replaceWith(frame);
            return true;
        } catch (error) {
            console.warn('[EnhancedX] Could not add video frame:', error);
            return false;
        }
    }

    async function captureVideoFrame(sourceVideo, targetVideo, fallbackUrl, signal) {
        throwIfAborted(signal);
        if (sourceVideo.videoWidth && sourceVideo.videoHeight) {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = sourceVideo.videoWidth;
                canvas.height = sourceVideo.videoHeight;
                const context = canvas.getContext('2d');
                if (!context) {
                    throw new Error('Could not create video frame canvas');
                }
                context.drawImage(sourceVideo, 0, 0);
                if (replaceVideoWithFrame(
                    sourceVideo,
                    targetVideo,
                    canvas.toDataURL('image/png')
                )) {
                    return true;
                }
            } catch (error) {
                console.warn(
                    '[EnhancedX] Direct video frame capture failed:',
                    error
                );
            }
        }

        const sourceUrl = sourceVideo.currentSrc || sourceVideo.src;
        const screenshotUrl = sourceUrl?.startsWith('blob:')
            ? fallbackUrl
            : sourceUrl || fallbackUrl;
        if (!screenshotUrl) {
            return false;
        }

        let objectUrl;
        const localVideo = document.createElement('video');
        localVideo.muted = true;
        localVideo.preload = 'auto';

        try {
            const videoBlob = await getScreenshotImageBlob(screenshotUrl, signal);
            objectUrl = URL.createObjectURL(videoBlob);
            localVideo.src = objectUrl;
            await waitForMediaEvent(localVideo, 'loadedmetadata', signal);
            throwIfAborted(signal);
            if (!localVideo.videoWidth || !localVideo.videoHeight) {
                return false;
            }
            await waitForMediaEvent(localVideo, 'loadeddata', signal);

            const time = Math.min(
                sourceVideo.currentTime || 0,
                Math.max(0, localVideo.duration - 0.001)
            );
            if (time > 0.01) {
                const seeked = waitForMediaEvent(localVideo, 'seeked', signal);
                localVideo.currentTime = time;
                await seeked;
            }
            throwIfAborted(signal);

            const canvas = document.createElement('canvas');
            canvas.width = localVideo.videoWidth;
            canvas.height = localVideo.videoHeight;
            const context = canvas.getContext('2d');
            if (!context) {
                throw new Error('Could not create video frame canvas');
            }
            context.drawImage(localVideo, 0, 0);
            return replaceVideoWithFrame(
                sourceVideo,
                targetVideo,
                canvas.toDataURL('image/png')
            );
        } catch (error) {
            if (error.name === 'AbortError') {
                throw error;
            }
            console.warn(
                '[EnhancedX] Could not capture video frame from its source:',
                error
            );
            return false;
        } finally {
            localVideo.pause();
            localVideo.removeAttribute('src');
            localVideo.load();
            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
            }
        }
    }

    function getVideoScreenshotBorderRadius(video, root) {
        const videoStyle = getComputedStyle(video);
        if (videoStyle.borderRadius !== '0px') {
            return videoStyle.borderRadius;
        }
        for (
            let ancestor = video.parentElement;
            ancestor && ancestor !== root;
            ancestor = ancestor.parentElement
        ) {
            const style = getComputedStyle(ancestor);
            if (
                style.borderRadius !== '0px' &&
                (style.overflow === 'hidden' ||
                    style.overflow === 'clip' ||
                    style.overflowX === 'hidden' ||
                    style.overflowY === 'hidden')
            ) {
                return style.borderRadius;
            }
        }
        return '0px';
    }

    async function renderPostScreenshot(article, videoSources = [], signal) {
        throwIfAborted(signal);
        const screenshotRoot = getScreenshotRoot(article);
        const bounds = screenshotRoot.getBoundingClientRect();
        const width = Math.ceil(bounds.width);
        const height = Math.ceil(bounds.height);

        if (!width || !height) {
            throw new Error('Не удалось определить размеры поста.');
        }

        const visualClone = screenshotRoot.cloneNode(true);
        visualClone.querySelectorAll(
            `.${BUTTON_CLASS}, .${COPY_BUTTON_CLASS}, .${SCREENSHOT_BUTTON_CLASS}, ` +
            `.${SCREENSHOT_QUEUE_BUTTON_CLASS}`
        ).forEach((button) => button.remove());
        hideScreenshotControls(visualClone);

        const sourceNodes = getRenderableNodes(screenshotRoot)
            .filter((node) =>
                !isOurControl(node) &&
                !isHiddenScreenshotControlNode(node)
            );
        const targetNodes = getRenderableNodes(visualClone);
        if (sourceNodes.length !== targetNodes.length) {
            throw new Error('Не удалось подготовить копию структуры поста.');
        }

        const screenshotTheme = settings.screenshotTheme;
        const screenshotBackground = screenshotTheme === 'dark'
            ? '#000000'
            : screenshotTheme === 'light'
                ? '#ffffff'
                : getScreenshotBackgroundColor(screenshotRoot);
        for (let index = 0; index < sourceNodes.length; index += 1) {
            inlineScreenshotThemeStyles(
                sourceNodes[index],
                targetNodes[index],
                screenshotTheme,
                screenshotRoot
            );
        }
        preserveScreenshotAuthorText(
            screenshotRoot,
            visualClone,
            getTweetInfo(article)?.username
        );
        for (const actionGroup of visualClone.querySelectorAll(
            '[role="group"]'
        )) {
            if (!actionGroup.querySelector('button, [role="button"]')) {
                continue;
            }
            actionGroup.style.setProperty('overflow', 'visible', 'important');
            for (const action of actionGroup.querySelectorAll(
                'button, [role="button"]'
            )) {
                action.style.setProperty('min-width', 'max-content', 'important');
                action.style.setProperty('flex-shrink', '0', 'important');
                action.style.setProperty('white-space', 'nowrap', 'important');
                action.style.setProperty('overflow', 'visible', 'important');
                action.style.setProperty('-webkit-line-clamp', 'unset', 'important');
            }
        }
        const pseudoColorStyles = getScreenshotPseudoColorStyles(
            sourceNodes,
            targetNodes
        );
        for (const control of visualClone.querySelectorAll(
            'button, [role="button"]'
        )) {
            const controlLabel = [
                control.textContent,
                control.getAttribute('aria-label'),
                control.getAttribute('title'),
                control.getAttribute('data-testid')
            ].filter(Boolean).join(' ');
            if (
                /^(показать оригинал|show original)$/i.test(control.textContent.trim()) ||
                /translation|translate|перевод|перевести|settings|настройки/i.test(controlLabel)
            ) {
                control.style.setProperty('outline', 'none', 'important');
                control.style.setProperty('box-shadow', 'none', 'important');
                control.style.setProperty('border', '0', 'important');
                control.style.setProperty('background-color', 'transparent', 'important');
            }
        }

        visualClone.style.setProperty('box-sizing', 'border-box');
        visualClone.style.setProperty('width', `${bounds.width}px`);
        visualClone.style.setProperty('height', 'auto');
        visualClone.style.setProperty('min-height', `${height}px`);
        visualClone.style.setProperty('max-height', 'none');
        visualClone.style.setProperty('overflow', 'visible');
        // Keep the foreignObject capture target at the viewport origin.
        visualClone.style.setProperty('position', 'fixed', 'important');
        visualClone.style.setProperty('left', '0px', 'important');
        visualClone.style.setProperty('top', '0px', 'important');
        visualClone.style.setProperty(
            'background-color',
            screenshotBackground,
            screenshotTheme === 'site' ? '' : 'important'
        );
        if (screenshotTheme !== 'site') {
            visualClone.style.setProperty('color-scheme', screenshotTheme);
        }

        const sourceVideos = Array.from(screenshotRoot.querySelectorAll('video'));
        const targetVideos = Array.from(visualClone.querySelectorAll('video'));
        const mediaPlacements = sourceVideos.map((video, sourceIndex) => {
            const rect = video.getBoundingClientRect();
            const style = getComputedStyle(video);
            return {
                sourceIndex,
                left: rect.left - bounds.left,
                top: rect.top - bounds.top,
                width: rect.width,
                height: rect.height,
                borderRadius: getVideoScreenshotBorderRadius(
                    video,
                    screenshotRoot
                ),
                objectFit: style.objectFit,
                loop: isGifVideo(video)
            };
        }).filter((placement) =>
            placement.width > 0 &&
            placement.height > 0 &&
            Number.isFinite(placement.left) &&
            Number.isFinite(placement.top)
        );
        for (let index = 0; index < sourceVideos.length; index += 1) {
            throwIfAborted(signal);
            const captured = await captureVideoFrame(
                sourceVideos[index],
                targetVideos[index],
                videoSources[index],
                signal
            );
            throwIfAborted(signal);
            if (!captured && targetVideos[index].poster) {
                const poster = document.createElement('div');
                poster.style.cssText = targetVideos[index].style.cssText;
                poster.style.backgroundImage =
                    `url("${targetVideos[index].poster}")`;
                poster.style.backgroundPosition = 'center';
                poster.style.backgroundRepeat = 'no-repeat';
                poster.style.backgroundSize = 'cover';
                targetVideos[index].replaceWith(poster);
            } else if (!captured) {
                const placeholder = document.createElement('div');
                placeholder.style.cssText = targetVideos[index].style.cssText;
                targetVideos[index].replaceWith(placeholder);
            }
        }

        await embedScreenshotImages(screenshotRoot, visualClone, signal);
        placeScreenshotAvatars(screenshotRoot, visualClone, bounds);
        inlineScreenshotSvgSymbols(visualClone);
        await embedScreenshotResources(visualClone, signal);
        if (document.fonts?.ready) {
            await document.fonts.ready;
        }
        throwIfAborted(signal);

        const screenshotRenderer = globalThis.html2canvas;
        if (typeof screenshotRenderer !== 'function') {
            throw new Error(
                'Не загрузился модуль отрисовки скриншота. Обновите скрипт в Tampermonkey.'
            );
        }

        const stagingArea = document.createElement('div');
        stagingArea.dataset.tmScreenshotStaging = '';
        stagingArea.style.cssText = [
            'position:fixed',
            'left:0',
            'top:0',
            `width:${width}px`,
            'box-sizing:border-box',
            'height:auto',
            'overflow:visible',
            `background:${screenshotBackground}`,
            'pointer-events:none',
            'z-index:-2147483648'
        ].join(';');
        stagingArea.append(pseudoColorStyles, visualClone);
        document.body.appendChild(stagingArea);
        addScreenshotLayoutDebug(visualClone, screenshotRoot);

        try {
            const desiredScale = Math.min(
                4,
                Math.max(3, (window.devicePixelRatio || 1) * 2)
            );
            const scale = Math.min(
                desiredScale,
                16000 / width,
                16000 / height
            );
            const canvas = await screenshotRenderer(visualClone, {
                backgroundColor: screenshotBackground,
                scale,
                width,
                height,
                windowWidth: window.innerWidth,
                windowHeight: window.innerHeight,
                scrollX: 0,
                scrollY: 0,
                foreignObjectRendering: true,
                useCORS: false,
                allowTaint: false,
                logging: false,
                imageTimeout: 15000
            });
            throwIfAborted(signal);

            return await new Promise((resolve, reject) => {
                if (signal?.aborted) {
                    reject(createAbortError());
                    return;
                }
                canvas.toBlob((blob) => {
                    if (signal?.aborted) {
                        reject(createAbortError());
                        return;
                    }
                    if (blob) {
                        resolve({
                            blob,
                            width,
                            height,
                            pixelWidth: canvas.width,
                            pixelHeight: canvas.height,
                            media: mediaPlacements,
                            background: screenshotBackground
                        });
                    } else {
                        reject(new Error('Не удалось сформировать PNG скриншота.'));
                    }
                }, 'image/png');
            });
        } finally {
            stagingArea.remove();
        }
    }

    async function getPlayableMediaBlob(video, fallbackUrl, signal) {
        const sourceUrl = video.currentSrc || video.src;
        const candidates = [
            fallbackUrl,
            sourceUrl && !sourceUrl.startsWith('blob:') ? sourceUrl : null
        ].filter((url, index, urls) => url && urls.indexOf(url) === index);
        let lastError;

        for (const candidate of candidates) {
            throwIfAborted(signal);
            try {
                return await requestBlob(candidate, signal);
            } catch (error) {
                if (error.name === 'AbortError') {
                    throw error;
                }
                lastError = error;
                console.warn('[EnhancedX] Video source failed:', candidate, error);
            }
        }

        if (lastError) {
            throw lastError;
        }
        throw new Error('Не удалось получить ссылку на исходное видео.');
    }

    function drawVideoFrameAtPlacement(
        context,
        video,
        x,
        y,
        width,
        height,
        objectFit,
        borderRadius,
        backgroundColor
    ) {
        const radius = Math.max(0, Math.min(
            width / 2,
            height / 2,
            Number.parseFloat(borderRadius) || 0
        ));
        const bleed = 1.25;
        context.save();
        context.beginPath();
        if (typeof context.roundRect === 'function') {
            context.roundRect(
                x - bleed,
                y - bleed,
                width + bleed * 2,
                height + bleed * 2,
                radius + bleed
            );
        } else {
            context.rect(
                x - bleed,
                y - bleed,
                width + bleed * 2,
                height + bleed * 2
            );
        }
        context.clip();
        context.fillStyle = backgroundColor || '#000000';
        context.fillRect(
            x - bleed,
            y - bleed,
            width + bleed * 2,
            height + bleed * 2
        );

        if (
            objectFit === 'cover' &&
            video.videoWidth / video.videoHeight > width / height
        ) {
            const sourceWidth = video.videoHeight * width / height;
            context.drawImage(
                video,
                (video.videoWidth - sourceWidth) / 2,
                0,
                sourceWidth,
                video.videoHeight,
                x,
                y,
                width,
                height
            );
        } else if (
            objectFit === 'cover' &&
            video.videoWidth / video.videoHeight < width / height
        ) {
            const sourceHeight = video.videoWidth * height / width;
            context.drawImage(
                video,
                0,
                (video.videoHeight - sourceHeight) / 2,
                video.videoWidth,
                sourceHeight,
                x,
                y,
                width,
                height
            );
        } else if (objectFit === 'contain') {
            const fitScale = Math.min(
                width / video.videoWidth,
                height / video.videoHeight
            );
            const drawWidth = video.videoWidth * fitScale;
            const drawHeight = video.videoHeight * fitScale;
            context.drawImage(
                video,
                x + (width - drawWidth) / 2,
                y + (height - drawHeight) / 2,
                drawWidth,
                drawHeight
            );
        } else {
            context.drawImage(video, x, y, width, height);
        }
        context.restore();
    }

    async function createCompositePostVideo(article, screenshot, sourceUrls, signal) {
        throwIfAborted(signal);
        if (typeof MediaRecorder === 'undefined') {
            throw new Error('Браузер не поддерживает создание видео MP4.');
        }

        const mimeType = [
            'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
            'video/mp4;codecs="avc1"',
            'video/mp4'
        ].find((type) => MediaRecorder.isTypeSupported(type));
        if (!mimeType) {
            throw new Error(
                'Этот браузер не умеет создавать MP4. Откройте публикацию в браузере с поддержкой записи MP4.'
            );
        }

        const image = await createImageBitmap(screenshot.blob);
        const outputScale = Math.min(1, 1920 / image.width, 1920 / image.height);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(2, Math.floor(image.width * outputScale / 2) * 2);
        canvas.height = Math.max(2, Math.floor(image.height * outputScale / 2) * 2);
        const context = canvas.getContext('2d');
        if (!context) {
            image.close();
            throw new Error('Не удалось создать кадр для MP4.');
        }

        const sourceVideos = getVideos(article);
        const media = [];
        let outputStream;
        let audioContext;
        let recorder;
        let animationFrameId;

        try {
            for (const placement of screenshot.media) {
                throwIfAborted(signal);
                const sourceVideo = sourceVideos[placement.sourceIndex];
                if (!sourceVideo) {
                    throw new Error('Не удалось сопоставить видео со скриншотом.');
                }

                const sourceBlob = await getPlayableMediaBlob(
                    sourceVideo,
                    sourceUrls[placement.sourceIndex],
                    signal
                );
                throwIfAborted(signal);
                const objectUrl = URL.createObjectURL(sourceBlob);
                const video = document.createElement('video');
                video.preload = 'auto';
                video.playsInline = true;
                video.loop = placement.loop;
                video.muted = true;
                video.src = objectUrl;
                media.push({ video, objectUrl, placement });
                await waitForMediaEvent(video, 'loadedmetadata', signal);
                await waitForMediaEvent(video, 'loadeddata', signal);
                throwIfAborted(signal);
                if (!video.videoWidth || !video.videoHeight) {
                    throw new Error('Не удалось декодировать исходное видео.');
                }
            }

            if (!media.length) {
                throw new Error('В публикации не найдено видимое видео.');
            }

            const audioSource = media.find(({ placement }) => !placement.loop);
            if (audioSource && typeof AudioContext !== 'undefined') {
                try {
                    audioContext = new AudioContext();
                    const destination = audioContext.createMediaStreamDestination();
                    const source = audioContext.createMediaElementSource(
                        audioSource.video
                    );
                    source.connect(destination);
                    await audioContext.resume();
                    outputStream = canvas.captureStream(30);
                    for (const track of destination.stream.getAudioTracks()) {
                        outputStream.addTrack(track);
                    }
                } catch (error) {
                    console.warn('[EnhancedX] Could not capture post audio:', error);
                    if (audioContext) {
                        await audioContext.close();
                    }
                    audioContext = null;
                }
            }

            outputStream = outputStream || canvas.captureStream(30);
            const hasAudioCapture = outputStream.getAudioTracks().length > 0;
            const duration = Math.max(...media.map(({ video }) => video.duration)
                .filter(Number.isFinite));
            if (!Number.isFinite(duration) || duration <= 0) {
                throw new Error('Не удалось определить длительность видео.');
            }

            await Promise.all(media.map(async ({ video, placement }) => {
                throwIfAborted(signal);
                video.muted =
                    !hasAudioCapture ||
                    !audioSource ||
                    placement.loop ||
                    video !== audioSource.video;
                try {
                    await video.play();
                } catch (error) {
                    video.muted = true;
                    console.warn(
                        '[EnhancedX] Video playback is muted for MP4 export:',
                        error
                    );
                    await video.play();
                }
            }));
            throwIfAborted(signal);

            const chunks = [];
            const outputBlob = await new Promise((resolve, reject) => {
                let settled = false;
                const settle = (callback, value) => {
                    if (settled) {
                        return;
                    }
                    settled = true;
                    signal?.removeEventListener('abort', onAbort);
                    callback(value);
                };
                const onAbort = () => {
                    if (recorder && recorder.state !== 'inactive') {
                        recorder.stop();
                    }
                    settle(reject, createAbortError());
                };
                if (signal?.aborted) {
                    reject(createAbortError());
                    return;
                }
                signal?.addEventListener('abort', onAbort, { once: true });

                try {
                    const videoBitsPerSecond = Math.min(
                        20_000_000,
                        Math.max(
                            8_000_000,
                            Math.round(
                                canvas.width * canvas.height * 30 * 0.12
                            )
                        )
                    );
                    recorder = new MediaRecorder(outputStream, {
                        mimeType,
                        videoBitsPerSecond,
                        audioBitsPerSecond: 192_000
                    });
                    recorder.addEventListener('dataavailable', (event) => {
                        if (event.data.size) {
                            chunks.push(event.data);
                        }
                    });
                    recorder.addEventListener('error', (event) => {
                        settle(reject, event.error || new Error('Ошибка записи MP4.'));
                    }, { once: true });
                    recorder.addEventListener('stop', () => {
                        const blob = new Blob(chunks, {
                            type: recorder.mimeType || mimeType
                        });
                        if (!blob.size || !blob.type.startsWith('video/mp4')) {
                            settle(reject, new Error('Браузер не создал файл MP4.'));
                            return;
                        }
                        settle(resolve, blob);
                    }, { once: true });
                    recorder.start(1000);
                } catch (error) {
                    settle(reject, error);
                    return;
                }

                const startedAt = performance.now();
                const drawFrame = () => {
                    if (signal?.aborted) {
                        onAbort();
                        return;
                    }
                    context.drawImage(image, 0, 0, canvas.width, canvas.height);
                    for (const { video, placement } of media) {
                        const x = placement.left / screenshot.width * canvas.width;
                        const y = placement.top / screenshot.height * canvas.height;
                        const width = placement.width / screenshot.width * canvas.width;
                        const height = placement.height / screenshot.height * canvas.height;
                        const scale = canvas.width / screenshot.width;
                        drawVideoFrameAtPlacement(
                            context,
                            video,
                            x,
                            y,
                            width,
                            height,
                            placement.objectFit,
                            `${(Number.parseFloat(placement.borderRadius) || 0) * scale}px`,
                            screenshot.background
                        );
                    }

                    if (performance.now() - startedAt >= duration * 1000) {
                        if (recorder.state !== 'inactive') {
                            recorder.stop();
                        }
                    } else {
                        animationFrameId = requestAnimationFrame(drawFrame);
                    }
                };
                animationFrameId = requestAnimationFrame(drawFrame);
            });

            return outputBlob;
        } finally {
            if (animationFrameId) {
                cancelAnimationFrame(animationFrameId);
            }
            if (recorder && recorder.state !== 'inactive') {
                recorder.stop();
            }
            outputStream?.getTracks().forEach((track) => track.stop());
            for (const { video, objectUrl } of media) {
                video.pause();
                video.removeAttribute('src');
                video.load();
                URL.revokeObjectURL(objectUrl);
            }
            if (audioContext && audioContext.state !== 'closed') {
                await audioContext.close();
            }
            image.close();
        }
    }

    async function saveCompositePostVideo(article, button, controller) {
        const signal = controller.signal;
        setScreenshotOperation(button, controller);
        try {
            const info = getTweetInfo(article);
            const sourceUrls = info
                ? await getPlayableMediaSources(info.username, info.id, signal)
                : [];
            throwIfAborted(signal);
            const screenshot = await renderPostScreenshot(article, sourceUrls, signal);
            const videoBlob = await createCompositePostVideo(
                article,
                screenshot,
                sourceUrls,
                signal
            );
            throwIfAborted(signal);
            const filename = info
                ? `${info.username}_${info.id}_post.mp4`
                : 'x-post.mp4';
            const objectUrl = URL.createObjectURL(videoBlob);
            const link = document.createElement('a');
            link.href = objectUrl;
            link.download = filename;
            link.style.display = 'none';
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
        } catch (error) {
            if (error.name === 'AbortError') {
                return;
            }
            console.error('[EnhancedX] Composite MP4 export error:', error);
            alert(`Не удалось сохранить публикацию в MP4: ${error.message}`);
        } finally {
            finishScreenshotOperation(button, controller);
        }
    }

    async function copyPostScreenshot(article, button) {
        const controller = new AbortController();
        const signal = controller.signal;
        setScreenshotOperation(button, controller);

        try {
            throwIfAborted(signal);
            if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
                throw new Error('Браузер не поддерживает запись изображения в буфер.');
            }

            let resolvePng;
            let rejectPng;
            const png = new Promise((resolve, reject) => {
                resolvePng = resolve;
                rejectPng = reject;
            });
            const write = navigator.clipboard.write([
                new ClipboardItem({ 'image/png': png })
            ]);
            renderPostScreenshot(article, [], signal).then(
                (screenshot) => resolvePng(screenshot.blob),
                rejectPng
            );
            await write;
            throwIfAborted(signal);

            button.dataset.copied = 'true';
            button.innerHTML = COPIED_ICON;
            window.setTimeout(() => {
                if (button.isConnected) {
                    button.dataset.copied = 'false';
                    button.innerHTML = SCREENSHOT_ICON;
                }
            }, 1400);
        } catch (error) {
            if (error.name === 'AbortError') {
                return;
            }
            console.error('[EnhancedX] Post screenshot error:', error);
            alert(`Не удалось скопировать скриншот поста: ${error.message}`);
        } finally {
            finishScreenshotOperation(button, controller);
            if (button.dataset.copied === 'true') {
                button.innerHTML = COPIED_ICON;
            }
        }
    }

    function getScreenshotQueueKey(article) {
        const info = getTweetInfo(article);
        if (info) {
            return `status:${info.id}`;
        }

        let key = screenshotPostKeys.get(article);
        if (!key) {
            batchScreenshotSequence += 1;
            key = `article:${batchScreenshotSequence}`;
            screenshotPostKeys.set(article, key);
        }
        return key;
    }

    function getScreenshotQueueLabel(entry) {
        const info = getTweetInfo(entry.article);
        const textElement = entry.article.querySelector(
            '[data-testid="tweetText"]'
        );
        const excerpt = (textElement?.innerText || '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 90);
        const author = info ? `@${info.username}` : 'Публикация';
        return excerpt ? `${author} — ${excerpt}` : author;
    }

    function updateScreenshotQueueButton(button, article) {
        const key = getScreenshotQueueKey(article);
        const entry = screenshotQueueByKey.get(key);
        const index = entry ? screenshotQueue.indexOf(entry) : -1;
        const signature = entry
            ? `queued:${index}:${entry.blob ? 'ready' : 'pending'}`
            : 'empty';
        button.disabled = screenshotQueueSaving;
        if (button.dataset.queueState === signature) {
            return;
        }

        button.dataset.queueState = signature;
        button.dataset.queued = String(Boolean(entry));
        if (entry) {
            const state = entry.blob ? '' : ' (подготовка)';
            button.setAttribute(
                'aria-label',
                `Удалить публикацию ${index + 1} из очереди${state}`
            );
            button.title = `Удалить из очереди${state}`;
            button.innerHTML =
                `<span class="tm-x-queue-number">${index + 1}</span>` +
                `<span class="tm-x-queue-remove-icon" aria-hidden="true">` +
                `${SCREENSHOT_QUEUE_REMOVE_ICON}</span>`;
        } else {
            button.setAttribute(
                'aria-label',
                'Добавить публикацию в очередь скриншотов'
            );
            button.title = 'Добавить в очередь скриншотов';
            button.innerHTML = SCREENSHOT_QUEUE_ADD_ICON;
        }
    }

    function updateScreenshotQueueButtons() {
        for (const button of document.querySelectorAll(
            `.${SCREENSHOT_QUEUE_BUTTON_CLASS}`
        )) {
            const article = findPostArticle(button) || button.closest('article');
            if (article) {
                updateScreenshotQueueButton(button, article);
            }
        }
        updateBatchScreenshotDialog();
    }

    function removeScreenshotQueueItem(entry) {
        const current = screenshotQueueByKey.get(entry.key);
        if (current !== entry || screenshotQueueSaving) {
            return;
        }
        entry.controller.abort();
        screenshotQueueByKey.delete(entry.key);
        const index = screenshotQueue.indexOf(entry);
        if (index >= 0) {
            screenshotQueue.splice(index, 1);
        }
        updateScreenshotQueueButtons();
    }

    function addScreenshotQueueItem(article) {
        if (screenshotQueueSaving) {
            return;
        }
        const key = getScreenshotQueueKey(article);
        if (screenshotQueueByKey.has(key)) {
            return;
        }

        const controller = new AbortController();
        const entry = {
            key,
            article,
            controller,
            blob: null,
            background: null,
            screenshot: null,
            sourceUrls: [],
            captureState: 'pending',
            readyPromise: null,
            resolveReady: null,
            rejectReady: null
        };
        entry.readyPromise = new Promise((resolve, reject) => {
            entry.resolveReady = resolve;
            entry.rejectReady = reject;
        });
        entry.readyPromise.catch(() => {});
        screenshotQueue.push(entry);
        screenshotQueueByKey.set(key, entry);
        updateScreenshotQueueButtons();
        scheduleScreenshotCaptureQueue();
    }

    function scheduleScreenshotCaptureQueue() {
        if (screenshotCaptureScheduled || screenshotCaptureRunning) {
            return;
        }
        screenshotCaptureScheduled = true;
        const run = () => {
            screenshotCaptureScheduled = false;
            processScreenshotCaptureQueue();
        };
        if (typeof requestIdleCallback === 'function') {
            requestIdleCallback(run, { timeout: 500 });
        } else {
            window.setTimeout(run, 100);
        }
    }

    async function processScreenshotCaptureQueue() {
        if (screenshotCaptureRunning) {
            return;
        }
        screenshotCaptureRunning = true;
        try {
            while (true) {
                const entry = screenshotQueue.find((item) =>
                    item.captureState === 'pending'
                );
                if (!entry) {
                    break;
                }
                entry.captureState = 'processing';
                updateScreenshotQueueButtons();
                try {
                    throwIfAborted(entry.controller.signal);
                    const info = getTweetInfo(entry.article);
                    if (getVideos(entry.article).length && info) {
                        try {
                            entry.sourceUrls = await getPlayableMediaSources(
                                info.username,
                                info.id,
                                entry.controller.signal
                            );
                        } catch (error) {
                            if (error.name === 'AbortError') {
                                throw error;
                            }
                            console.warn(
                                '[EnhancedX] Could not resolve queued video sources:',
                                error
                            );
                        }
                    }
                    const screenshot = await renderPostScreenshot(
                        entry.article,
                        entry.sourceUrls,
                        entry.controller.signal
                    );
                    throwIfAborted(entry.controller.signal);
                    if (screenshotQueueByKey.get(entry.key) === entry) {
                        entry.screenshot = screenshot;
                        entry.blob = screenshot.blob;
                        entry.background = screenshot.background;
                        entry.captureState = 'ready';
                        entry.resolveReady(entry);
                        updateScreenshotQueueButtons();
                    }
                } catch (error) {
                    entry.captureState = 'failed';
                    entry.rejectReady(error);
                    if (
                        screenshotQueueByKey.get(entry.key) === entry &&
                        error.name !== 'AbortError'
                    ) {
                        console.error(
                            '[EnhancedX] Screenshot queue capture error:',
                            error
                        );
                        removeScreenshotQueueItem(entry);
                        alert(
                            `Не удалось добавить публикацию в очередь скриншотов: ${error.message}`
                        );
                    }
                }
                await new Promise((resolve) =>
                    requestAnimationFrame(() => resolve())
                );
            }
        } finally {
            screenshotCaptureRunning = false;
            if (screenshotQueue.some((entry) =>
                entry.captureState === 'pending'
            )) {
                scheduleScreenshotCaptureQueue();
            }
        }
    }

    function createBatchScreenshotDialog() {
        if (batchScreenshotOverlay) {
            return;
        }

        const overlay = document.createElement('div');
        overlay.className = BATCH_SCREENSHOT_OVERLAY_CLASS;
        overlay.hidden = true;
        overlay.addEventListener('click', (event) => {
            if (event.target === overlay) {
                closeBatchScreenshotDialog();
            }
        });

        const dialog = document.createElement('section');
        dialog.className = BATCH_SCREENSHOT_DIALOG_CLASS;
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-labelledby', 'tm-x-batch-title');
        dialog.addEventListener('click', (event) => event.stopPropagation());

        const header = document.createElement('header');
        header.className = 'tm-x-batch-header';
        const title = document.createElement('h2');
        title.id = 'tm-x-batch-title';
        title.textContent = 'Сохранить очередь скриншотов';
        header.appendChild(title);
        dialog.appendChild(header);

        const intro = document.createElement('p');
        intro.className = 'tm-x-batch-intro';
        intro.textContent =
            'Публикации будут сохранены в порядке, в котором вы добавили их в очередь.';
        dialog.appendChild(intro);

        const list = document.createElement('ol');
        list.className = 'tm-x-batch-list';
        list.dataset.batchList = '';
        dialog.appendChild(list);

        const choices = document.createElement('div');
        choices.setAttribute('role', 'radiogroup');
        choices.setAttribute('aria-label', 'Способ сохранения');
        for (const [value, label] of [
            ['combined', 'Объединить в один файл'],
            [
                'separate',
                'Сохранить отдельно (видео — MP4, остальные — PNG)'
            ],
            ['clipboard', 'Скопировать объединённое изображение в буфер']
        ]) {
            const option = document.createElement('label');
            option.className = 'tm-x-batch-choice';
            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = 'tm-x-batch-mode';
            radio.value = value;
            radio.checked = value === 'combined';
            const text = document.createElement('span');
            text.textContent = label;
            option.append(radio, text);
            choices.appendChild(option);
        }
        dialog.appendChild(choices);

        const status = document.createElement('p');
        status.className = 'tm-x-batch-status';
        status.dataset.batchStatus = '';
        dialog.appendChild(status);

        const actions = document.createElement('div');
        actions.className = 'tm-x-batch-actions';
        const cancelButton = document.createElement('button');
        cancelButton.type = 'button';
        cancelButton.textContent = 'Отмена';
        cancelButton.addEventListener('click', closeBatchScreenshotDialog);
        const saveButton = document.createElement('button');
        saveButton.type = 'button';
        saveButton.dataset.batchSave = '';
        saveButton.textContent = 'Сохранить';
        saveButton.addEventListener('click', () => {
            const mode = dialog.querySelector(
                'input[name="tm-x-batch-mode"]:checked'
            )?.value;
            if (mode && batchScreenshotInitiator) {
                saveQueuedScreenshots(batchScreenshotInitiator, mode);
            }
        });
        actions.append(cancelButton, saveButton);
        dialog.appendChild(actions);

        overlay.appendChild(dialog);
        document.body.appendChild(overlay);
        batchScreenshotOverlay = overlay;
        batchScreenshotDialog = dialog;
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape' && !batchScreenshotOverlay.hidden) {
                closeBatchScreenshotDialog();
            }
        });
    }

    function openBatchScreenshotDialog(button) {
        createBatchScreenshotDialog();
        batchScreenshotInitiator = button;
        updateBatchScreenshotDialog();
        batchScreenshotOverlay.hidden = false;
        batchScreenshotDialog.querySelector('[data-batch-save]')?.focus();
    }

    function closeBatchScreenshotDialog() {
        if (!batchScreenshotOverlay || batchScreenshotOverlay.hidden) {
            return;
        }
        batchScreenshotOverlay.hidden = true;
        const initiator = batchScreenshotInitiator;
        batchScreenshotInitiator = null;
        if (initiator?.isConnected) {
            initiator.focus();
        }
    }

    function updateBatchScreenshotDialog() {
        if (!batchScreenshotDialog) {
            return;
        }

        const list = batchScreenshotDialog.querySelector('[data-batch-list]');
        const signature = screenshotQueue.map((entry, index) =>
            `${index}:${entry.key}:${entry.captureState}`
        ).join('|');
        if (batchScreenshotOverlay.dataset.queueSignature !== signature) {
            batchScreenshotOverlay.dataset.queueSignature = signature;
            list.replaceChildren(...screenshotQueue.map((entry, index) => {
                const item = document.createElement('li');
                item.className = 'tm-x-batch-item';
                const summary = document.createElement('span');
                summary.className = 'tm-x-batch-item-summary';
                const state = entry.captureState === 'ready'
                    ? ''
                    : entry.captureState === 'failed'
                        ? ' — ошибка'
                        : ' — подготовка…';
                summary.textContent = `${getScreenshotQueueLabel(entry)}${state}`;

                const itemActions = document.createElement('span');
                itemActions.className = 'tm-x-batch-item-actions';
                for (const [direction, glyph, label] of [
                    [-1, '↑', 'Переместить выше'],
                    [1, '↓', 'Переместить ниже']
                ]) {
                    const moveButton = document.createElement('button');
                    moveButton.type = 'button';
                    moveButton.textContent = glyph;
                    moveButton.title = label;
                    moveButton.setAttribute('aria-label', label);
                    moveButton.disabled = screenshotQueueSaving ||
                        (direction < 0 && index === 0) ||
                        (direction > 0 && index === screenshotQueue.length - 1);
                    moveButton.addEventListener('click', () =>
                        moveScreenshotQueueItem(entry, direction)
                    );
                    itemActions.appendChild(moveButton);
                }

                const removeButton = document.createElement('button');
                removeButton.type = 'button';
                removeButton.textContent = '×';
                removeButton.title = 'Удалить из очереди';
                removeButton.setAttribute('aria-label', 'Удалить из очереди');
                removeButton.disabled = screenshotQueueSaving;
                removeButton.addEventListener('click', () =>
                    removeScreenshotQueueItem(entry)
                );
                itemActions.appendChild(removeButton);
                item.append(summary, itemActions);
                return item;
            }));
        }

        const pending = screenshotQueue.filter((entry) =>
            entry.captureState !== 'ready'
        ).length;
        const status = batchScreenshotDialog.querySelector('[data-batch-status]');
        const nextStatus = pending
            ? `Подготавливается: ${pending} из ${screenshotQueue.length}.`
            : `Готово к обработке: ${screenshotQueue.length}.`;
        if (status.textContent !== nextStatus) {
            status.textContent = nextStatus;
        }
        const saveButton = batchScreenshotDialog.querySelector('[data-batch-save]');
        saveButton.disabled =
            !screenshotQueue.length || pending > 0 || screenshotQueueSaving;
        const hasVideo = screenshotQueue.some((entry) =>
            getVideos(entry.article).length > 0
        );
        const combinedOption = batchScreenshotDialog.querySelector(
            'input[value="combined"]'
        );
        const combinedLabel = combinedOption?.parentElement.querySelector('span');
        if (combinedLabel) {
            combinedLabel.textContent = hasVideo
                ? 'Объединить в видео MP4'
                : 'Объединить в один PNG';
        }
    }

    function moveScreenshotQueueItem(entry, direction) {
        if (screenshotQueueSaving) {
            return;
        }
        const index = screenshotQueue.indexOf(entry);
        const target = index + direction;
        if (index < 0 || target < 0 || target >= screenshotQueue.length) {
            return;
        }
        screenshotQueue.splice(index, 1);
        screenshotQueue.splice(target, 0, entry);
        updateScreenshotQueueButtons();
    }

    function downloadScreenshotBlob(blob, filename, signal) {
        return new Promise((resolve, reject) => {
            const objectUrl = URL.createObjectURL(blob);
            let request;
            let finished = false;
            const finish = (error) => {
                if (finished) {
                    return;
                }
                finished = true;
                signal?.removeEventListener('abort', onAbort);
                URL.revokeObjectURL(objectUrl);
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            };
            const onAbort = () => {
                try {
                    request?.abort?.();
                } catch (error) {
                    console.warn(
                        '[EnhancedX] Could not cancel screenshot download:',
                        error
                    );
                }
                finish(createAbortError());
            };

            if (signal?.aborted) {
                finish(createAbortError());
                return;
            }
            signal?.addEventListener('abort', onAbort, { once: true });

            try {
                request = GM_download({
                    url: objectUrl,
                    name: filename,
                    saveAs: false,
                    onload: () => finish(),
                    onerror: (error) => finish(
                        new Error(error?.error || 'Download failed')
                    ),
                    ontimeout: () => finish(
                        new Error('Download timed out')
                    ),
                    onabort: () => finish(createAbortError())
                });
            } catch (error) {
                finish(error);
            }
        });
    }

    async function createCombinedScreenshotBlob(entries, signal) {
        if (typeof createImageBitmap !== 'function') {
            throw new Error('Браузер не поддерживает объединение изображений.');
        }
        const dimensions = entries.map(({ screenshot }) => ({
            width: screenshot.pixelWidth || screenshot.width,
            height: screenshot.pixelHeight || screenshot.height
        }));
        const maxWidth = Math.max(...dimensions.map(({ width }) => width));
        const gap = 24;
        const naturalHeight =
            dimensions.reduce((height, image) => height + image.height, 0) +
            gap * Math.max(0, dimensions.length - 1);
        const scale = Math.min(
            1,
            16000 / maxWidth,
            16000 / naturalHeight,
            Math.sqrt(40000000 / (maxWidth * naturalHeight))
        );
        const width = Math.max(1, Math.floor(maxWidth * scale));
        const height = Math.max(1, Math.floor(naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) {
            throw new Error('Не удалось создать объединённое изображение.');
        }
        context.fillStyle = entries[0].screenshot.background || '#ffffff';
        context.fillRect(0, 0, width, height);

        let top = 0;
        for (let index = 0; index < entries.length; index += 1) {
            throwIfAborted(signal);
            const image = await createImageBitmap(entries[index].screenshot.blob);
            const imageWidth = Math.floor(image.width * scale);
            const imageHeight = Math.floor(image.height * scale);
            context.drawImage(
                image,
                Math.floor((width - imageWidth) / 2),
                top,
                imageWidth,
                imageHeight
            );
            image.close();
            top += imageHeight + Math.floor(gap * scale);
        }

        return await new Promise((resolve, reject) => {
            canvas.toBlob((blob) => {
                if (signal?.aborted) {
                    reject(createAbortError());
                } else if (blob) {
                    resolve(blob);
                } else {
                    reject(new Error('Не удалось сформировать PNG.'));
                }
            }, 'image/png');
        });
    }

    async function createCompositeBatchVideo(entries, signal) {
        if (typeof MediaRecorder === 'undefined') {
            throw new Error('Браузер не поддерживает создание видео MP4.');
        }
        const mimeType = [
            'video/mp4;codecs="avc1.42E01E,mp4a.40.2"',
            'video/mp4;codecs="avc1"',
            'video/mp4'
        ].find((type) => MediaRecorder.isTypeSupported(type));
        if (!mimeType) {
            throw new Error(
                'Этот браузер не умеет создавать MP4. Откройте публикацию в браузере с поддержкой записи MP4.'
            );
        }

        const cards = entries.map((entry) => ({ entry }));
        const media = [];
        let outputStream;
        let audioContext;
        let recorder;
        let animationFrameId;
        try {
            const gap = 24;
            const maxWidth = Math.max(...cards.map(({ entry }) =>
                entry.screenshot.pixelWidth || entry.screenshot.width
            ));
            const naturalHeight =
                cards.reduce((height, { entry }) =>
                    height + (entry.screenshot.pixelHeight || entry.screenshot.height),
                0) +
                gap * Math.max(0, cards.length - 1);
            const outputScale = Math.min(
                1,
                1920 / maxWidth,
                1920 / naturalHeight,
                Math.sqrt(40000000 / (maxWidth * naturalHeight))
            );
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(
                2,
                Math.floor(maxWidth * outputScale / 2) * 2
            );
            canvas.height = Math.max(
                2,
                Math.floor(naturalHeight * outputScale / 2) * 2
            );
            const context = canvas.getContext('2d');
            if (!context) {
                throw new Error('Не удалось создать кадр для MP4.');
            }
            context.imageSmoothingQuality = 'high';
            context.fillStyle = entries[0].screenshot.background || '#ffffff';
            context.fillRect(0, 0, canvas.width, canvas.height);

            let top = 0;
            for (const card of cards) {
                throwIfAborted(signal);
                const pixelWidth = card.entry.screenshot.pixelWidth ||
                    card.entry.screenshot.width;
                const pixelHeight = card.entry.screenshot.pixelHeight ||
                    card.entry.screenshot.height;
                const drawWidth = pixelWidth * outputScale;
                const drawHeight = pixelHeight * outputScale;
                card.layout = {
                    left: (canvas.width - drawWidth) / 2,
                    top,
                    width: drawWidth,
                    height: drawHeight,
                    scaleX: drawWidth / card.entry.screenshot.width,
                    scaleY: drawHeight / card.entry.screenshot.height
                };
                const image = await createImageBitmap(card.entry.screenshot.blob);
                context.drawImage(
                    image,
                    card.layout.left,
                    card.layout.top,
                    card.layout.width,
                    card.layout.height
                );
                image.close();
                top += drawHeight + gap * outputScale;

                const sourceVideos = getVideos(card.entry.article);
                for (const placement of card.entry.screenshot.media) {
                    throwIfAborted(signal);
                    const sourceVideo = sourceVideos[placement.sourceIndex];
                    if (!sourceVideo) {
                        throw new Error(
                            'Не удалось сопоставить видео из очереди с публикацией.'
                        );
                    }
                    const blob = await getPlayableMediaBlob(
                        sourceVideo,
                        card.entry.sourceUrls[placement.sourceIndex],
                        signal
                    );
                    throwIfAborted(signal);
                    const objectUrl = URL.createObjectURL(blob);
                    const video = document.createElement('video');
                    video.preload = 'auto';
                    video.playsInline = true;
                    video.loop = placement.loop;
                    video.muted = true;
                    video.src = objectUrl;
                    media.push({
                        video,
                        objectUrl,
                        placement,
                        card
                    });
                    await waitForMediaEvent(video, 'loadedmetadata', signal);
                    await waitForMediaEvent(video, 'loadeddata', signal);
                    throwIfAborted(signal);
                    if (!video.videoWidth || !video.videoHeight) {
                        throw new Error('Не удалось декодировать исходное видео.');
                    }
                }
            }

            if (!media.length) {
                throw new Error('В очереди нет видеопубликаций.');
            }

            const audioSource = media.find(({ placement }) => !placement.loop);
            if (audioSource && typeof AudioContext !== 'undefined') {
                try {
                    audioContext = new AudioContext();
                    const destination = audioContext.createMediaStreamDestination();
                    const source = audioContext.createMediaElementSource(
                        audioSource.video
                    );
                    source.connect(destination);
                    await audioContext.resume();
                    outputStream = canvas.captureStream(30);
                    for (const track of destination.stream.getAudioTracks()) {
                        outputStream.addTrack(track);
                    }
                } catch (error) {
                    console.warn(
                        '[EnhancedX] Could not capture queued video audio:',
                        error
                    );
                    if (audioContext) {
                        await audioContext.close();
                    }
                    audioContext = null;
                }
            }
            outputStream = outputStream || canvas.captureStream(30);
            const hasAudio = outputStream.getAudioTracks().length > 0;
            const duration = Math.max(...media.map(({ video }) => video.duration)
                .filter(Number.isFinite));
            if (!Number.isFinite(duration) || duration <= 0) {
                throw new Error('Не удалось определить длительность видео.');
            }

            await Promise.all(media.map(async ({ video, placement }) => {
                throwIfAborted(signal);
                video.muted =
                    !hasAudio ||
                    !audioSource ||
                    placement.loop ||
                    video !== audioSource.video;
                try {
                    await video.play();
                } catch (error) {
                    video.muted = true;
                    await video.play();
                }
            }));

            const chunks = [];
            const outputBlob = await new Promise((resolve, reject) => {
                let settled = false;
                const settle = (callback, value) => {
                    if (settled) {
                        return;
                    }
                    settled = true;
                    signal?.removeEventListener('abort', onAbort);
                    callback(value);
                };
                const onAbort = () => {
                    if (recorder && recorder.state !== 'inactive') {
                        recorder.stop();
                    }
                    settle(reject, createAbortError());
                };
                if (signal?.aborted) {
                    reject(createAbortError());
                    return;
                }
                signal?.addEventListener('abort', onAbort, { once: true });

                try {
                    const videoBitsPerSecond = Math.min(
                        20_000_000,
                        Math.max(
                            8_000_000,
                            Math.round(
                                canvas.width * canvas.height * 30 * 0.12
                            )
                        )
                    );
                    recorder = new MediaRecorder(outputStream, {
                        mimeType,
                        videoBitsPerSecond,
                        audioBitsPerSecond: 192_000
                    });
                    recorder.addEventListener('dataavailable', (event) => {
                        if (event.data.size) {
                            chunks.push(event.data);
                        }
                    });
                    recorder.addEventListener('error', (event) => {
                        settle(
                            reject,
                            event.error || new Error('Ошибка записи MP4.')
                        );
                    }, { once: true });
                    recorder.addEventListener('stop', () => {
                        const blob = new Blob(chunks, {
                            type: recorder.mimeType || mimeType
                        });
                        if (!blob.size || !blob.type.startsWith('video/mp4')) {
                            settle(
                                reject,
                                new Error('Браузер не создал файл MP4.')
                            );
                        } else {
                            settle(resolve, blob);
                        }
                    }, { once: true });
                    recorder.start(1000);
                } catch (error) {
                    settle(reject, error);
                    return;
                }

                const startedAt = performance.now();
                const drawFrame = () => {
                    if (signal?.aborted) {
                        onAbort();
                        return;
                    }
                    for (const item of media) {
                        const { placement, card, video } = item;
                        const x = card.layout.left +
                            placement.left * card.layout.scaleX;
                        const y = card.layout.top +
                            placement.top * card.layout.scaleY;
                        const width = placement.width * card.layout.scaleX;
                        const height = placement.height * card.layout.scaleY;
                        const radiusScale = Math.min(
                            card.layout.scaleX,
                            card.layout.scaleY
                        );
                        drawVideoFrameAtPlacement(
                            context,
                            video,
                            x,
                            y,
                            width,
                            height,
                            placement.objectFit,
                            `${(Number.parseFloat(placement.borderRadius) || 0) * radiusScale}px`,
                            card.entry.screenshot.background
                        );
                    }

                    if (performance.now() - startedAt >= duration * 1000) {
                        if (recorder.state !== 'inactive') {
                            recorder.stop();
                        }
                    } else {
                        animationFrameId = requestAnimationFrame(drawFrame);
                    }
                };
                animationFrameId = requestAnimationFrame(drawFrame);
            });
            return outputBlob;
        } finally {
            if (animationFrameId) {
                cancelAnimationFrame(animationFrameId);
            }
            if (recorder && recorder.state !== 'inactive') {
                recorder.stop();
            }
            outputStream?.getTracks().forEach((track) => track.stop());
            for (const { video, objectUrl } of media) {
                video.pause();
                video.removeAttribute('src');
                video.load();
                URL.revokeObjectURL(objectUrl);
            }
            if (audioContext && audioContext.state !== 'closed') {
                await audioContext.close();
            }
        }
    }

    function copyScreenshotBlobToClipboard(blob) {
        if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
            throw new Error('Браузер не поддерживает запись изображения в буфер.');
        }
        return navigator.clipboard.write([
            new ClipboardItem({ 'image/png': Promise.resolve(blob) })
        ]);
    }

    function clearScreenshotQueue() {
        screenshotQueue.length = 0;
        screenshotQueueByKey.clear();
        updateScreenshotQueueButtons();
    }

    async function saveQueuedScreenshots(button, mode) {
        if (screenshotQueueSaving || !screenshotQueue.length) {
            return;
        }

        const controller = new AbortController();
        const signal = controller.signal;
        const entries = screenshotQueue.slice();
        let downloadedCount = 0;
        let copied = false;
        screenshotQueueSaving = true;
        setScreenshotOperation(button, controller);
        updateScreenshotQueueButtons();

        try {
            await Promise.all(entries.map((entry) => entry.readyPromise));
            throwIfAborted(signal);
            if (mode === 'clipboard') {
                const blobPromise = createCombinedScreenshotBlob(entries, signal);
                const clipboardPromise =
                    copyScreenshotBlobToClipboard(blobPromise);
                await Promise.all([blobPromise, clipboardPromise]);
                throwIfAborted(signal);
                copied = true;
            } else if (mode === 'combined') {
                const hasVideo = entries.some((entry) =>
                    entry.screenshot.media.length > 0
                );
                const blob = hasVideo
                    ? await createCompositeBatchVideo(entries, signal)
                    : await createCombinedScreenshotBlob(entries, signal);
                throwIfAborted(signal);
                const extension = hasVideo ? 'mp4' : 'png';
                await downloadScreenshotBlob(
                    blob,
                    `x-posts-${Date.now()}.${extension}`,
                    signal
                );
                downloadedCount = 1;
            } else if (mode === 'separate') {
                for (let index = 0; index < entries.length; index += 1) {
                    throwIfAborted(signal);
                    const entry = entries[index];
                    const info = getTweetInfo(entry.article);
                    const username = (info?.username || `post-${index + 1}`)
                        .replace(/[^a-z0-9_-]/gi, '_');
                    const postId = info?.id || `${Date.now()}-${index + 1}`;
                    const hasVideo = entry.screenshot.media.length > 0;
                    const blob = hasVideo
                        ? await createCompositePostVideo(
                            entry.article,
                            entry.screenshot,
                            entry.sourceUrls,
                            signal
                        )
                        : entry.screenshot.blob;
                    throwIfAborted(signal);
                    await downloadScreenshotBlob(
                        blob,
                        `${username}_${postId}_post.${hasVideo ? 'mp4' : 'png'}`,
                        signal
                    );
                    downloadedCount += 1;
                }
            }

            clearScreenshotQueue();
            closeBatchScreenshotDialog();
            if (copied) {
                button.dataset.copied = 'true';
                button.innerHTML = COPIED_ICON;
                window.setTimeout(() => {
                    if (button.isConnected) {
                        button.dataset.copied = 'false';
                        button.innerHTML = SCREENSHOT_ICON;
                    }
                }, 1400);
            }
        } catch (error) {
            if (error.name !== 'AbortError') {
                console.error(
                    '[EnhancedX] Screenshot queue export error:',
                    error
                );
                const partial = downloadedCount
                    ? ` Уже сохранено файлов: ${downloadedCount}.`
                    : '';
                alert(
                    `Не удалось сохранить очередь скриншотов: ${error.message}.${partial} Очередь оставлена для повторной попытки.`
                );
            }
        } finally {
            screenshotQueueSaving = false;
            updateScreenshotQueueButtons();
            finishScreenshotOperation(button, controller);
            if (copied && button.isConnected) {
                button.dataset.copied = 'true';
                button.innerHTML = COPIED_ICON;
            }
        }
    }

    function handleScreenshotButtonClick(article, button) {
        if (screenshotQueue.length) {
            openBatchScreenshotDialog(button);
            return;
        }
        if (getVideos(article).length) {
            saveCompositePostVideo(article, button, new AbortController());
        } else {
            copyPostScreenshot(article, button);
        }
    }

    // ------------------------------------------------------------
    // X Syndication API
    // ------------------------------------------------------------

    function getSyndicationUrl(tweetId) {
        const token = (
            (Number(tweetId) / 1e15) * Math.PI
        ).toString(36).replace(/(0+|\.)/g, '');

        return `https://cdn.syndication.twimg.com/tweet-result` +
            `?id=${tweetId}&token=${encodeURIComponent(token)}`;
    }

    function getSyndicationVideoSources(data) {
        return (data?.mediaDetails || [])
            .map((item) => {
                const variants = (item?.video_info?.variants || [])
                    .filter((variant) =>
                        variant?.content_type === 'video/mp4' && variant?.url
                    )
                    .sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
                return variants[0]?.url || null;
            })
            .filter(Boolean);
    }

    async function getPlayableMediaSources(username, tweetId, signal) {
        try {
            const text = await request(getSyndicationUrl(tweetId), signal);
            const sources = getSyndicationVideoSources(JSON.parse(text));
            if (sources.length) {
                return sources;
            }
        } catch (error) {
            if (error.name === 'AbortError') {
                throw error;
            }
            console.warn('[EnhancedX] Could not resolve Syndication video sources:', error);
        }

        try {
            const url =
                `https://api.fxtwitter.com/${encodeURIComponent(username)}/status/${tweetId}`;
            const text = await request(url, signal);
            const data = JSON.parse(text);
            if (data?.code !== 200 || !data?.tweet) {
                throw new Error('FxTwitter API failed');
            }

            const sources = (data.tweet?.media?.videos || [])
                .map((video) => video?.url)
                .filter(Boolean);
            if (sources.length) {
                return sources;
            }
            throw new Error('No video sources found');
        } catch (error) {
            if (error.name === 'AbortError') {
                throw error;
            }
            console.warn('[EnhancedX] Could not resolve FxTwitter video sources:', error);
        }

        throw new Error('Не удалось получить постоянные ссылки на видео для сохранения.');
    }

    async function getFromSyndication(tweetId) {
        const text = await request(getSyndicationUrl(tweetId));
        const data = JSON.parse(text);

        const media = data?.mediaDetails || [];

        const variants = [];

        for (const item of media) {
            const videoVariants = item?.video_info?.variants || [];

            for (const variant of videoVariants) {
                if (
                    variant?.content_type === 'video/mp4' &&
                    variant?.url
                ) {
                    variants.push({
                        url: variant.url,
                        bitrate: variant.bitrate || 0,
                        width: item?.original_info?.width || 0,
                        height: item?.original_info?.height || 0
                    });
                }
            }
        }

        if (!variants.length) {
            throw new Error('No MP4 found');
        }

        // Best quality = highest bitrate
        variants.sort((a, b) => b.bitrate - a.bitrate);

        return variants[0];
    }

    // ------------------------------------------------------------
    // FxTwitter fallback
    // ------------------------------------------------------------

    async function getFromFxTwitter(username, tweetId) {
        const url =
            `https://api.fxtwitter.com/${encodeURIComponent(username)}/status/${tweetId}`;

        const text = await request(url);
        const data = JSON.parse(text);

        if (data?.code !== 200 || !data?.tweet) {
            throw new Error('FxTwitter API failed');
        }

        const videos = data.tweet?.media?.videos || [];

        if (!videos.length) {
            throw new Error('No video found');
        }

        // FxTwitter already returns the selected video URL.
        // If several are available, use the largest resolution.
        videos.sort((a, b) => {
            const areaA = (a.width || 0) * (a.height || 0);
            const areaB = (b.width || 0) * (b.height || 0);

            return areaB - areaA;
        });

        return {
            url: videos[0].url,
            width: videos[0].width || 0,
            height: videos[0].height || 0
        };
    }

    // ------------------------------------------------------------
    // Download
    // ------------------------------------------------------------

    function waitForMediaEvent(mediaElement, eventName, signal) {
        throwIfAborted(signal);
        if (
            (eventName === 'loadedmetadata' && mediaElement.readyState >= 1) ||
            (eventName === 'loadeddata' && mediaElement.readyState >= 2)
        ) {
            return Promise.resolve();
        }

        return new Promise((resolve, reject) => {
            const onEvent = () => {
                cleanup();
                resolve();
            };
            const onError = () => {
                cleanup();
                reject(new Error('Could not decode GIF source video'));
            };
            const onAbort = () => {
                cleanup();
                reject(createAbortError());
            };
            const cleanup = () => {
                mediaElement.removeEventListener(eventName, onEvent);
                mediaElement.removeEventListener('error', onError);
                signal?.removeEventListener('abort', onAbort);
            };

            mediaElement.addEventListener(eventName, onEvent, { once: true });
            mediaElement.addEventListener('error', onError, { once: true });
            signal?.addEventListener('abort', onAbort, { once: true });
        });
    }

    function quantizeFrame(imageData) {
        const rgba = imageData.data;
        const indexedPixels = new Uint8Array(imageData.width * imageData.height);

        for (let source = 0, target = 0; source < rgba.length; source += 4) {
            indexedPixels[target++] =
                (rgba[source] & 0xe0) |
                ((rgba[source + 1] & 0xe0) >> 3) |
                (rgba[source + 2] >> 6);
        }

        return indexedPixels;
    }

    function encodeLzw(pixels) {
        const clearCode = 256;
        const endCode = 257;
        let nextCode = 258;
        let codeSize = 9;
        let bitBuffer = 0;
        let bitCount = 0;
        const bytes = [];
        const dictionary = new Map();

        const writeCode = (code) => {
            bitBuffer |= code << bitCount;
            bitCount += codeSize;

            while (bitCount >= 8) {
                bytes.push(bitBuffer & 0xff);
                bitBuffer >>>= 8;
                bitCount -= 8;
            }
        };

        const resetDictionary = () => {
            dictionary.clear();
            nextCode = 258;
            codeSize = 9;
        };

        writeCode(clearCode);
        let prefix = pixels[0];

        for (let index = 1; index < pixels.length; index += 1) {
            const symbol = pixels[index];
            const key = prefix * 256 + symbol;
            const existingCode = dictionary.get(key);

            if (existingCode !== undefined) {
                prefix = existingCode;
                continue;
            }

            writeCode(prefix);
            if (nextCode < 4096) {
                dictionary.set(key, nextCode++);
                if (nextCode > (1 << codeSize) && codeSize < 12) {
                    codeSize += 1;
                }
            } else {
                writeCode(clearCode);
                resetDictionary();
            }
            prefix = symbol;
        }

        writeCode(prefix);
        writeCode(endCode);
        if (bitCount > 0) {
            bytes.push(bitBuffer & 0xff);
        }

        return new Uint8Array(bytes);
    }

    function encodeGif(frames, width, height) {
        const bytes = [];
        const writeByte = (value) => bytes.push(value & 0xff);
        const writeWord = (value) => {
            writeByte(value);
            writeByte(value >> 8);
        };
        const writeText = (text) => {
            for (let index = 0; index < text.length; index += 1) {
                writeByte(text.charCodeAt(index));
            }
        };
        const writeSubBlocks = (data) => {
            for (let offset = 0; offset < data.length; offset += 255) {
                const size = Math.min(255, data.length - offset);
                writeByte(size);
                for (let index = 0; index < size; index += 1) {
                    writeByte(data[offset + index]);
                }
            }
            writeByte(0);
        };

        writeText('GIF89a');
        writeWord(width);
        writeWord(height);
        writeByte(0xf7);
        writeByte(0);
        writeByte(0);

        for (let color = 0; color < 256; color += 1) {
            writeByte(Math.round(((color >> 5) & 0x07) * 255 / 7));
            writeByte(Math.round(((color >> 2) & 0x07) * 255 / 7));
            writeByte(Math.round((color & 0x03) * 255 / 3));
        }

        writeByte(0x21);
        writeByte(0xff);
        writeByte(11);
        writeText('NETSCAPE2.0');
        writeByte(3);
        writeByte(1);
        writeWord(0);
        writeByte(0);

        for (const frame of frames) {
            writeByte(0x21);
            writeByte(0xf9);
            writeByte(4);
            writeByte(0);
            writeWord(frame.delay);
            writeByte(0);
            writeByte(0);

            writeByte(0x2c);
            writeWord(0);
            writeWord(0);
            writeWord(width);
            writeWord(height);
            writeByte(0);
            writeByte(8);
            writeSubBlocks(frame.data);
        }

        writeByte(0x3b);
        return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
    }

    async function convertVideoToGif(videoBlob) {
        const videoUrl = URL.createObjectURL(videoBlob);
        const video = document.createElement('video');
        video.muted = true;
        video.preload = 'auto';
        video.src = videoUrl;

        try {
            await waitForMediaEvent(video, 'loadedmetadata');
            if (!Number.isFinite(video.duration) || video.duration <= 0) {
                throw new Error('GIF source video has no valid duration');
            }

            const width = video.videoWidth;
            const height = video.videoHeight;
            if (!width || !height) {
                throw new Error('GIF source video has invalid dimensions');
            }

            const canvas = document.createElement('canvas');
            const context = canvas.getContext('2d', { willReadFrequently: true });

            if (!context) {
                throw new Error('Could not create GIF conversion canvas');
            }

            canvas.width = width;
            canvas.height = height;
            await waitForMediaEvent(video, 'loadeddata');

            return await new Promise((resolve, reject) => {
                const frames = [];
                let callbackId = null;
                let animationFrameId = null;
                let finished = false;
                let previousMediaTime = null;
                let lastFrameDelay = 1;
                let lastIntervalCentiseconds = 1;
                let delayRemainder = 0;

                const cleanup = () => {
                    if (
                        callbackId !== null &&
                        typeof video.cancelVideoFrameCallback === 'function'
                    ) {
                        video.cancelVideoFrameCallback(callbackId);
                    }
                    if (animationFrameId !== null) {
                        cancelAnimationFrame(animationFrameId);
                    }
                    video.removeEventListener('ended', onEnded);
                    video.removeEventListener('error', onError);
                };

                const finish = (error) => {
                    if (finished) {
                        return;
                    }
                    finished = true;
                    cleanup();

                    if (error) {
                        reject(error);
                        return;
                    }
                    if (!frames.length) {
                        reject(new Error('No frames could be read from GIF source'));
                        return;
                    }

                    frames[frames.length - 1].delay = Math.min(
                        65535,
                        Math.max(
                            1,
                            Math.round(
                                lastIntervalCentiseconds + delayRemainder
                            )
                        )
                    );
                    resolve(encodeGif(frames, width, height));
                };

                const onEnded = () => {
                    animationFrameId = requestAnimationFrame(() => finish());
                };
                const onError = () => {
                    finish(new Error('Could not decode GIF source video'));
                };

                const captureFrame = (mediaTime) => {
                    if (finished || mediaTime <= (previousMediaTime ?? -1)) {
                        return;
                    }

                    if (previousMediaTime !== null) {
                        lastIntervalCentiseconds =
                            (mediaTime - previousMediaTime) * 100;
                        const exactDelay =
                            lastIntervalCentiseconds + delayRemainder;
                        lastFrameDelay = Math.min(
                            65535,
                            Math.max(1, Math.round(exactDelay))
                        );
                        delayRemainder = exactDelay - lastFrameDelay;
                        frames[frames.length - 1].delay = lastFrameDelay;
                    }

                    context.drawImage(video, 0, 0, width, height);
                    frames.push({
                        data: encodeLzw(quantizeFrame(
                            context.getImageData(0, 0, width, height)
                        )),
                        delay: 1
                    });
                    previousMediaTime = mediaTime;
                };

                const scheduleFrame = () => {
                    if (finished || video.ended) {
                        return;
                    }

                    if (typeof video.requestVideoFrameCallback === 'function') {
                        callbackId = video.requestVideoFrameCallback(
                            (_now, metadata) => {
                                captureFrame(metadata.mediaTime);
                                scheduleFrame();
                            }
                        );
                        return;
                    }

                    animationFrameId = requestAnimationFrame(() => {
                        captureFrame(video.currentTime);
                        scheduleFrame();
                    });
                };

                video.addEventListener('ended', onEnded);
                video.addEventListener('error', onError);
                scheduleFrame();
                video.play().catch((error) => finish(error));
            });
        } finally {
            video.pause();
            video.removeAttribute('src');
            video.load();
            URL.revokeObjectURL(videoUrl);
        }
    }

    function downloadFile(
        url,
        filename,
        button,
        objectUrl,
        idleIcon = DOWNLOAD_ICON
    ) {
        return new Promise((resolve, reject) => {
            let finished = false;
            const finish = (error) => {
                if (finished) {
                    return;
                }
                finished = true;
                if (objectUrl) {
                    URL.revokeObjectURL(objectUrl);
                }
                setButtonLoading(button, false, idleIcon);
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            };

            try {
                GM_download({
                    url,
                    name: filename,
                    saveAs: true,
                    onload: () => finish(),
                    onerror: (error) => finish(
                        new Error(error?.error || 'Download failed')
                    ),
                    ontimeout: () => finish(new Error('Download timed out'))
                });
            } catch (error) {
                finish(error);
            }
        });
    }

    async function downloadMedia(media, info, button) {
        setButtonLoading(button, true);
        const sourceUrl = new URL(media.url);
        const extension = sourceUrl.pathname.match(/\.([a-z0-9]{2,5})$/i)?.[1]
            ?.toLowerCase();
        const supportedExtensions = new Set(['mp4', 'gif', 'webm', 'mov']);
        const fileExtension = media.isGif || !supportedExtensions.has(extension)
            ? 'mp4'
            : extension;

        return downloadFile(
            media.url,
            `${info.username}_${info.id}.${fileExtension}`,
            button,
            null
        );
    }

    // ------------------------------------------------------------
    // Main handler
    // ------------------------------------------------------------

    async function handleDownload(article, button) {
        const info = getTweetInfo(article);

        if (!info) {
            alert('Не удалось определить пост X.');
            return;
        }

        setButtonLoading(button, true);

        try {
            let media = null;

            // First attempt: X public syndication endpoint
            try {
                media = await getFromSyndication(info.id);
            } catch (error) {
                console.warn(
                    '[EnhancedX] Syndication failed:',
                    error
                );
            }

            // Fallback: FxTwitter
            if (!media) {
                media = await getFromFxTwitter(
                    info.username,
                    info.id
                );

            }

            if (!media?.url) {
                throw new Error('Video URL not found');
            }

            const videos = getVideos(article);
            const downloadVideo = videos.find((video) =>
                button.parentElement.contains(video)
            ) || videos[0];
            media.isGif = Boolean(
                downloadVideo && isGifVideo(downloadVideo)
            );

            await downloadMedia(media, info, button);

        } catch (error) {
            console.error('[EnhancedX]', error);

            setButtonLoading(button, false);

            alert(
                `Не удалось скачать медиа: ${error.message}\n\n` +
                'Проверьте, что пост доступен, и консоль браузера (F12).'
            );
        }
    }

    // ------------------------------------------------------------
    // Button
    // ------------------------------------------------------------

    function createButton(article, container) {
        const existingButton = article.querySelector(
            `.${BUTTON_CLASS}:not(.${COPY_BUTTON_CLASS})`
        );

        if (existingButton) {
            if (existingButton.parentElement !== container) {
                restoreMediaContainer(existingButton.parentElement);
                prepareMediaContainer(container);
                container.appendChild(existingButton);
            }
            return;
        }

        const button = document.createElement('button');

        button.className = BUTTON_CLASS;
        button.type = 'button';
        button.setAttribute('aria-label', 'Скачать видео или GIF');
        button.title = 'Скачать видео / GIF';
        button.innerHTML = DOWNLOAD_ICON;

        button.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();

            handleDownload(article, button);
        });
        prepareMediaContainer(container);
        container.appendChild(button);
    }

    function createCopyButton(container, image) {
        let button = container.querySelector(`.${COPY_BUTTON_CLASS}`);

        if (button) {
            copyButtonImageTargets.set(button, image);
            return;
        }

        button = document.createElement('button');
        button.className = `${BUTTON_CLASS} ${COPY_BUTTON_CLASS}`;
        button.type = 'button';
        button.setAttribute('aria-label', 'Скопировать изображение');
        button.title = 'Скопировать изображение';
        button.innerHTML = COPY_ICON;
        button.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();

            const currentImage = copyButtonImageTargets.get(button);
            if (currentImage?.isConnected) {
                copyImageToClipboard(currentImage, button);
            }
        });

        copyButtonImageTargets.set(button, image);
        prepareMediaContainer(container);
        container.appendChild(button);
    }

    function createScreenshotButton(article) {
        const actionGroup = article.querySelector(
            '[role="group"][aria-label], [role="group"], [data-testid="tweet-actions"]'
        );
        const existingButton = article.querySelector(
            `.${SCREENSHOT_BUTTON_CLASS}`
        );
        const existingQueueButton = article.querySelector(
            `.${SCREENSHOT_QUEUE_BUTTON_CLASS}`
        );

        if (!actionGroup) {
            existingButton?.remove();
            existingQueueButton?.remove();
            return;
        }

        const hasVideo = getVideos(article).length > 0;
        const label = hasVideo
            ? 'Сохранить публикацию в MP4'
            : 'Скопировать скриншот поста';
        const button = existingButton || document.createElement('button');
        button.className = `${SCREENSHOT_BUTTON_CLASS} text-secondary`;
        button.type = 'button';
        button.setAttribute('aria-label', label);
        button.title = label;

        if (!existingButton) {
            button.innerHTML = SCREENSHOT_ICON;
            button.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                const activeOperation = screenshotOperations.get(button);
                if (activeOperation) {
                    activeOperation.abort();
                    return;
                }
                handleScreenshotButtonClick(article, button);
            });
        }

        if (!screenshotOperations.has(button)) {
            button.setAttribute('aria-label', label);
            button.title = label;
        }
        if (button.parentElement !== actionGroup) {
            actionGroup.appendChild(button);
        }

        const queueButton = existingQueueButton ||
            document.createElement('button');
        queueButton.className =
            `${SCREENSHOT_QUEUE_BUTTON_CLASS} text-secondary`;
        queueButton.type = 'button';
        if (!existingQueueButton) {
            queueButton.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                if (screenshotQueueSaving) {
                    return;
                }
                const key = getScreenshotQueueKey(article);
                const entry = screenshotQueueByKey.get(key);
                if (entry) {
                    removeScreenshotQueueItem(entry);
                } else {
                    addScreenshotQueueItem(article);
                }
            });
        }
        if (queueButton.parentElement !== actionGroup) {
            actionGroup.appendChild(queueButton);
        }
        updateScreenshotQueueButton(queueButton, article);
    }

    // ------------------------------------------------------------
    // Scanner
    // ------------------------------------------------------------

    function scan() {
        ensureSettingsEntry();

        const tweets = getPostArticles();

        for (const article of tweets) {
            let videos;
            try {
                videos = getVideos(article);
            } catch (error) {
                console.error('[EnhancedX] Video discovery failed:', error);
            }

            if (videos) {
                try {
                    const downloadButton = article.querySelector(
                        `.${BUTTON_CLASS}:not(.${COPY_BUTTON_CLASS})`
                    );

                    if (videos.length) {
                        const mediaContainer = getMediaContainer(
                            article,
                            videos[0]
                        );

                        enableArticlePlayback(article);
                        for (const video of videos) {
                            configureVideo(video, article);
                        }

                        if (settings.videoDownloadButton) {
                            createButton(article, mediaContainer);
                        } else if (downloadButton) {
                            restoreMediaContainer(downloadButton.parentElement);
                            downloadButton.remove();
                        }
                    } else if (downloadButton) {
                        restoreMediaContainer(downloadButton.parentElement);
                        downloadButton.remove();
                    }
                } catch (error) {
                    console.error('[EnhancedX] Video scan failed:', error);
                }
            }

            try {
                const postImages = getPostImageItems(article);
                const imageContainers = new Set(
                    postImages.map(({ container }) => container)
                );
                if (settings.imageCopyButton) {
                    for (const { container, image } of postImages) {
                        createCopyButton(container, image);
                    }
                }
                for (const copyButton of article.querySelectorAll(
                    `.${COPY_BUTTON_CLASS}`
                )) {
                    if (
                        !settings.imageCopyButton ||
                        !imageContainers.has(copyButton.parentElement)
                    ) {
                        restoreMediaContainer(copyButton.parentElement);
                        copyButton.remove();
                    }
                }
            } catch (error) {
                console.error('[EnhancedX] Image scan failed:', error);
            }

            try {
                if (settings.postScreenshotButton) {
                    createScreenshotButton(article);
                } else {
                    article.querySelector(`.${SCREENSHOT_BUTTON_CLASS}`)?.remove();
                    article.querySelector(
                        `.${SCREENSHOT_QUEUE_BUTTON_CLASS}`
                    )?.remove();
                }
            } catch (error) {
                console.error('[EnhancedX] Screenshot button scan failed:', error);
            }
        }

        for (const video of managedVideos) {
            if (!video.isConnected) {
                videoObserver?.unobserve(video);
                managedVideos.delete(video);
            }
        }
    }

    // ------------------------------------------------------------
    // Styles
    // ------------------------------------------------------------

    function injectStyles() {
        let style = document.querySelector('style[data-enhancedx-styles]');
        if (!style) {
            style = document.createElement('style');
            style.dataset.enhancedxStyles = 'true';
            document.head.appendChild(style);
        }

        style.textContent = `
            .${SETTINGS_ENTRY_CLASS} {
                appearance: none;
                border: 0;
                background: transparent;
                color: inherit;
                text-align: left;
                cursor: pointer;
            }

            .${SETTINGS_ENTRY_CLASS}:hover,
            .${SETTINGS_ENTRY_CLASS}:focus-visible {
                background-color: var(--x-hover-subtle, rgba(127, 127, 127, 0.12));
            }

            .${SETTINGS_OVERLAY_CLASS} {
                position: fixed;
                inset: 0;
                z-index: 2147483000;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 20px;
                background: transparent;
                color-scheme: inherit;
            }

            .${SETTINGS_OVERLAY_CLASS}[hidden] {
                display: none;
            }

            .${SETTINGS_DIALOG_CLASS} {
                width: min(600px, 100%);
                max-height: min(800px, 90vh);
                overflow-y: auto;
                border: 1px solid color-mix(in srgb, CanvasText 14%, transparent);
                border-radius: 16px;
                background: Canvas;
                color: CanvasText;
                box-shadow: 0 8px 28px rgba(0, 0, 0, 0.25);
                font-family: TwitterChirp, -apple-system, BlinkMacSystemFont,
                    "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            }

            .tm-x-settings-header {
                position: sticky;
                top: 0;
                z-index: 1;
                min-height: 58px;
                padding: 0 16px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 16px;
                border-bottom: 1px solid color-mix(in srgb, CanvasText 14%, transparent);
                background: Canvas;
            }

            .tm-x-settings-header h2 {
                margin: 0;
                font-size: 20px;
                font-weight: 800;
            }

            .tm-x-settings-close {
                width: 36px;
                height: 36px;
                padding: 0;
                border: 0;
                border-radius: 50%;
                background: transparent;
                color: inherit;
                font: inherit;
                font-size: 28px;
                line-height: 1;
                cursor: pointer;
            }

            .tm-x-settings-close:hover {
                background: color-mix(in srgb, currentColor 10%, transparent);
            }

            .tm-x-settings-intro {
                margin: 0;
                padding: 14px 20px 4px;
                color: GrayText;
                font-size: 14px;
            }

            .tm-x-settings-list {
                padding: 4px 20px 0;
            }

            .tm-x-settings-row {
                min-height: 76px;
                padding: 14px 0;
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 20px;
                border-bottom: 1px solid color-mix(in srgb, CanvasText 14%, transparent);
            }

            .tm-x-settings-copy {
                min-width: 0;
            }

            .tm-x-settings-copy h3 {
                margin: 0 0 4px;
                font-size: 16px;
                font-weight: 700;
            }

            .tm-x-settings-copy p {
                margin: 0;
                color: GrayText;
                font-size: 14px;
                line-height: 1.35;
            }

            .tm-x-settings-toggle {
                position: relative;
                width: 42px;
                height: 24px;
                flex: 0 0 42px;
                padding: 0;
                border: 0;
                border-radius: 9999px;
                background: GrayText;
                cursor: pointer;
                transition: background-color 0.15s ease;
            }

            .tm-x-settings-toggle::after {
                position: absolute;
                top: 3px;
                left: 3px;
                width: 18px;
                height: 18px;
                border-radius: 50%;
                background: white;
                content: "";
                transition: transform 0.15s ease;
            }

            .tm-x-settings-toggle[data-enabled="true"] {
                background: rgb(29, 155, 240);
            }

            .tm-x-settings-toggle[data-enabled="true"]::after {
                transform: translateX(18px);
            }

            .tm-x-settings-toggle:focus-visible,
            .tm-x-settings-select:focus-visible,
            .tm-x-settings-close:focus-visible,
            .${SETTINGS_ENTRY_CLASS}:focus-visible {
                outline: 2px solid rgb(29, 155, 240);
                outline-offset: 2px;
            }

            .tm-x-settings-theme-row {
                margin: 0 20px;
            }

            .tm-x-settings-select {
                max-width: 160px;
                padding: 8px 28px 8px 10px;
                border: 1px solid color-mix(in srgb, CanvasText 25%, transparent);
                border-radius: 8px;
                background: Canvas;
                color: CanvasText;
                font: inherit;
            }

            @media (max-width: 480px) {
                .${SETTINGS_OVERLAY_CLASS} {
                    padding: 0;
                }

                .${SETTINGS_DIALOG_CLASS} {
                    width: 100%;
                    max-height: 100%;
                    min-height: 100%;
                    border: 0;
                    border-radius: 0;
                }

                .tm-x-settings-row {
                    gap: 12px;
                }

                .tm-x-settings-select {
                    max-width: 125px;
                }
            }

            .${SCREENSHOT_BUTTON_CLASS} {
                appearance: none;
                width: 34px;
                height: 34px;
                padding: 0;
                margin: 0;
                flex: 0 0 34px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border: 0;
                border-radius: 9999px;
                background: transparent;
                color: var(--x-fg-secondary, #536471);
                cursor: pointer;
                transition:
                    background 0.15s ease,
                    color 0.15s ease,
                    transform 0.15s ease;
            }

            .${SCREENSHOT_BUTTON_CLASS} svg {
                display: block;
                width: 20px;
                height: 20px;
                overflow: visible;
            }

            .${SCREENSHOT_BUTTON_CLASS}:hover {
                background: rgba(29, 155, 240, 0.1);
                color: rgb(29, 155, 240);
            }

            .${SCREENSHOT_BUTTON_CLASS}[data-copied="true"] {
                color: rgb(0, 186, 124);
            }

            .${SCREENSHOT_BUTTON_CLASS}:disabled {
                cursor: wait;
                opacity: 0.7;
            }

            .${SCREENSHOT_BUTTON_CLASS}[data-loading="true"] {
                cursor: pointer;
            }

            .${SCREENSHOT_BUTTON_CLASS} .tm-x-download-spinner {
                transform-box: fill-box;
                transform-origin: center;
                animation: tm-x-download-spin 0.8s linear infinite;
            }

            .${BUTTON_CLASS} {
                position: absolute;

                top: 8px;
                right: 8px;

                z-index: 10;

                width: 34px;
                height: 34px;

                padding: 0;
                margin: 0;

                display: flex;
                align-items: center;
                justify-content: center;

                border: 0;
                border-radius: 9999px;

                background: rgba(15, 20, 25, 0.82);
                color: #ffffff;
                box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
                -webkit-backdrop-filter: blur(4px);
                backdrop-filter: blur(4px);

                cursor: pointer;

                opacity: 0;
                visibility: hidden;
                pointer-events: none;

                transition:
                    background 0.15s ease,
                    opacity 0.15s ease,
                    transform 0.15s ease,
                    visibility 0.15s ease;
            }

            .${BUTTON_CLASS}[data-loading="true"],
            .${BUTTON_CLASS}[data-copied="true"] {
                opacity: 0.95;
                visibility: visible;
                pointer-events: auto;
            }

            .tm-x-media-controls:hover > .${BUTTON_CLASS},
            .tm-x-media-controls:focus-within > .${BUTTON_CLASS} {
                opacity: 0.85;
                visibility: visible;
                pointer-events: auto;
            }

            .${BUTTON_CLASS}:hover {
                opacity: 1;
                visibility: visible;
                pointer-events: auto;
            }

            .${COPY_BUTTON_CLASS} {
                top: 8px;
            }

            .${COPY_BUTTON_CLASS}[data-copied="true"] {
                background: rgb(0, 186, 124);
                opacity: 1;
            }

            .${BUTTON_CLASS} svg {
                display: block;
                width: 20px;
                height: 20px;
            }

            .${BUTTON_CLASS}:hover {
                background: rgb(29, 155, 240);
                color: #ffffff;
                transform: scale(1.08);
            }

            .${BUTTON_CLASS}:active {
                transform: scale(0.95);
            }

            .${SCREENSHOT_QUEUE_BUTTON_CLASS} {
                appearance: none;
                width: 34px;
                height: 34px;
                padding: 0;
                margin: 0;
                flex: 0 0 34px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                border: 0;
                border-radius: 9999px;
                background: transparent;
                color: var(--x-fg-secondary, #536471);
                cursor: pointer;
                transition:
                    background 0.15s ease,
                    color 0.15s ease;
            }

            .${SCREENSHOT_QUEUE_BUTTON_CLASS} svg {
                display: block;
                width: 20px;
                height: 20px;
            }

            .${SCREENSHOT_QUEUE_BUTTON_CLASS}:hover {
                background: rgba(29, 155, 240, 0.1);
                color: rgb(29, 155, 240);
            }

            .${SCREENSHOT_QUEUE_BUTTON_CLASS}[data-queued="true"] {
                font: inherit;
            }

            .tm-x-queue-number {
                color: var(--x-fg-brand, rgb(29, 155, 240));
                font-family: inherit;
                font-feature-settings: inherit;
                font-size: 13px;
                font-variant-numeric: inherit;
                font-weight: 500;
                line-height: 1;
            }

            .${SCREENSHOT_QUEUE_BUTTON_CLASS} .tm-x-queue-remove-icon {
                display: none;
            }

            .${SCREENSHOT_QUEUE_BUTTON_CLASS}[data-queued="true"]:hover
                .tm-x-queue-number,
            .${SCREENSHOT_QUEUE_BUTTON_CLASS}[data-queued="true"]:focus-visible
                .tm-x-queue-number {
                display: none;
            }

            .${SCREENSHOT_QUEUE_BUTTON_CLASS}[data-queued="true"]:hover
                .tm-x-queue-remove-icon,
            .${SCREENSHOT_QUEUE_BUTTON_CLASS}[data-queued="true"]:focus-visible
                .tm-x-queue-remove-icon {
                display: block;
            }

            .${BATCH_SCREENSHOT_OVERLAY_CLASS} {
                position: fixed;
                inset: 0;
                z-index: 2147483001;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 20px;
                background: transparent;
                color-scheme: inherit;
            }

            .${BATCH_SCREENSHOT_OVERLAY_CLASS}[hidden] {
                display: none;
            }

            .${BATCH_SCREENSHOT_DIALOG_CLASS} {
                width: min(460px, 100%);
                max-height: min(680px, 90vh);
                overflow-y: auto;
                padding: 20px;
                border: 1px solid color-mix(in srgb, CanvasText 14%, transparent);
                border-radius: 16px;
                background: Canvas;
                color: CanvasText;
                box-shadow: 0 8px 28px rgba(0, 0, 0, 0.25);
                font-family: TwitterChirp, -apple-system, BlinkMacSystemFont,
                    "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            }

            .tm-x-batch-header {
                display: flex;
                align-items: center;
                justify-content: flex-start;
                gap: 12px;
            }

            .tm-x-batch-header h2 {
                margin: 0;
                font-size: 20px;
                font-weight: 800;
            }

            .tm-x-batch-intro,
            .tm-x-batch-status {
                color: GrayText;
                font-size: 14px;
                line-height: 1.4;
            }

            .tm-x-batch-list {
                max-height: min(38vh, 360px);
                min-height: 64px;
                margin: 12px 0;
                padding: 0 0 0 28px;
                overflow-x: hidden;
                overflow-y: auto;
                font-size: 14px;
            }

            .tm-x-batch-item {
                display: flex;
                align-items: center;
                gap: 8px;
                min-height: 44px;
                padding: 5px 0;
                border-bottom: 1px solid color-mix(in srgb, CanvasText 12%, transparent);
            }

            .tm-x-batch-item-summary {
                min-width: 0;
                flex: 1;
                display: -webkit-box;
                overflow: hidden;
                overflow-wrap: anywhere;
                -webkit-box-orient: vertical;
                -webkit-line-clamp: 2;
            }

            .tm-x-batch-item-actions {
                flex: 0 0 auto;
                display: inline-flex;
                align-items: center;
                gap: 2px;
            }

            .tm-x-batch-item-actions button {
                width: 28px;
                height: 28px;
                padding: 0;
                border: 0;
                border-radius: 50%;
                background: transparent;
                color: inherit;
                font: inherit;
                font-size: 18px;
                cursor: pointer;
            }

            .tm-x-batch-item-actions button:hover:not(:disabled) {
                background: color-mix(in srgb, CanvasText 12%, transparent);
                color: rgb(29, 155, 240);
            }

            .tm-x-batch-item-actions button:disabled {
                opacity: 0.4;
                cursor: default;
            }

            .tm-x-batch-choice {
                display: flex;
                align-items: flex-start;
                gap: 10px;
                margin: 10px 0;
                font-size: 14px;
                line-height: 1.4;
            }

            .tm-x-batch-choice input {
                margin: 2px 0 0;
                accent-color: rgb(29, 155, 240);
            }

            .tm-x-batch-actions {
                display: flex;
                justify-content: flex-end;
                gap: 10px;
                margin-top: 20px;
            }

            .tm-x-batch-actions button {
                min-height: 36px;
                padding: 0 14px;
                border: 1px solid color-mix(in srgb, CanvasText 25%, transparent);
                border-radius: 9999px;
                background: transparent;
                color: inherit;
                font: inherit;
                cursor: pointer;
            }

            .tm-x-batch-actions [data-batch-save] {
                border-color: rgb(29, 155, 240);
                background: rgb(29, 155, 240);
                color: white;
                font-weight: 700;
            }

            .tm-x-batch-actions button:disabled {
                cursor: wait;
                opacity: 0.55;
            }

            .${BUTTON_CLASS}:disabled {
                cursor: wait;
                opacity: 0.7;
            }

            .${BUTTON_CLASS}[data-loading="true"] {
                cursor: wait;
            }

            .${BUTTON_CLASS} .tm-x-download-spinner {
                animation: tm-x-download-spin 0.8s linear infinite;
            }

            @keyframes tm-x-download-spin {
                from {
                    transform: rotate(0deg);
                }

                to {
                    transform: rotate(360deg);
                }
            }

            @media (hover: none) {
                .${BUTTON_CLASS} {
                    opacity: 0.85;
                    visibility: visible;
                    pointer-events: auto;
                }
            }
        `;

    }

    // ------------------------------------------------------------
    // Init
    // ------------------------------------------------------------

    function init() {
        if (initialized) {
            return;
        }
        initialized = true;
        injectStyles();
        createSettingsPanel();
        videoObserver = new IntersectionObserver((entries) => {
            for (const entry of entries) {
                const video = entry.target;
                const article = videoArticles.get(video);
                if (
                    !document.hidden &&
                    settings.hoverVideoPlayback &&
                    entry.isIntersecting &&
                    entry.intersectionRatio > 0 &&
                    resumeEligibleVideos.has(video) &&
                    article &&
                    lastPointerPosition &&
                    getVideoAtPointer(
                        article,
                        lastPointerPosition.x,
                        lastPointerPosition.y
                    ) === video &&
                    isOutsideAutoplaySafeZone(video)
                ) {
                    startVideoWithAudio(video);
                }
            }
        }, {
            threshold: [0, 0.25]
        });
        document.addEventListener('pointermove', (event) => {
            lastPointerPosition = {
                x: event.clientX,
                y: event.clientY
            };

            if (document.hidden || !settings.hoverVideoPlayback) {
                return;
            }

            const article = event.target instanceof Element
                ? findPostArticle(event.target)
                : null;
            if (article) {
                startArticleVideos(article, event.clientX, event.clientY);
            } else if (hoveredPlaybackVideo) {
                stopArticlePlayback(videoArticles.get(hoveredPlaybackVideo));
            }
        }, { passive: true });
        document.addEventListener('visibilitychange', onVisibilityChange);
        scan();

        const observer = new MutationObserver(() => {
            if (scanFrame) {
                return;
            }
            scanFrame = window.requestAnimationFrame(() => {
                scanFrame = 0;
                scan();
            });
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['aria-expanded', 'data-state', 'data-closed']
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();