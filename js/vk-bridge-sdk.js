'use strict';

/**
 * Обёртка над VK Bridge для платформы "VK Игры" (VK Games).
 * Тот же интерфейс, что у YandexSDK, чтобы игра могла работать на обеих площадках.
 *
 * Возможности:
 * - Инициализация VK Bridge
 * - Показ рекламы (interstitial + rewarded) через рекламную сеть VK Appscentrum
 * - Облачные сохранения через storage VK Bridge
 * - Определение языка платформы
 *
 * ВАЖНО: вне платформы VK (локально) все методы — безопасные no-op.
 */
const VKSDK = (function () {
  let initialized = false;
  let initedPromise = null;
  let lang = null;
  let clientInfo = null;

  /** Флаг «мы на платформе VK» — bridge доступен и инициализирован */
  function isAvailable() {
    return typeof vkBridge !== 'undefined';
  }

  /**
   * Инициализация VK Bridge. Возвращает Promise(boolean) — доступна ли платформа.
   */
  function init(options) {
    if (initedPromise) return initedPromise;
    options = options || {};

    initedPromise = new Promise(resolve => {
      if (!isAvailable()) {
        initialized = false;
        resolve(false);
        return;
      }
      // VK Bridge инициализируется через send('VKWebAppInit')
      try {
        vkBridge.send('VKWebAppInit', {}).then(() => {
          initialized = true;
          // Пытаемся выяснить язык и инфу о клиенте
          return getClientInfo();
        }).then(() => resolve(true))
          .catch(() => { resolve(true); });
      } catch (e) {
        initialized = false;
        resolve(false);
      }
    });
    return initedPromise;
  }

  /** Тянет язык и platform от VK Bridge. */
  function getClientInfo() {
    return vkBridge.send('VKWebAppGetClientInfo', {})
      .then(info => {
        clientInfo = info;
        if (info && info.language) lang = info.language;
        // VK использует names по-своему: language бывает 'ru', 'en' и т.д.
        return info;
      })
      .catch(() => null);
  }

  function fullscreen() { /* у VK нет LoadingAPI — no-op */ }

  /** Интерстициальная (полноэкранная) реклама. */
  function showInterstitial() {
    if (!initialized) return Promise.resolve(false);
    return vkBridge.send('VKWebAppShowInterstitialAd', {})
      .then(() => true)
      .catch(() => false);
  }

  /** Наградная реклама. Резолвится true, если реклама досмотрена. */
  function showRewarded() {
    if (!initialized) return Promise.resolve(false);
    return vkBridge.send('VKWebAppShowRewardedAd', {})
      .then(data => {
        // data.result === true, если награда получена
        return !!(data && (data.result === true || data.rewarded === true));
      })
      .catch(() => false);
  }

  /* ---------------- СОХРАНЕНИЯ (VK storage) ---------------- */
  const DATA_FIELD = 'save2048_vk';
  const STORAGE_KEYS = 'save2048';
  const STORAGE_SCOPES = [DATA_FIELD];

  /** Сохранить состояние в облако VK. */
  function cloudSave(src) {
    if (!initialized) return Promise.resolve(false);
    return vkBridge.send('VKWebAppStorageSet', {
      key: STORAGE_KEYS,
      value: JSON.stringify(src || {}),
    }).then(() => true).catch(() => false);
  }

  /** Загрузить состояние из облака VK. Возвращает объект или null. */
  function cloudLoad() {
    if (!initialized) return Promise.resolve(null);
    return vkBridge.send('VKWebAppStorageGet', {
      keys: [STORAGE_KEYS],
    }).then(data => {
      const keys = (data && data.keys) || [];
      const item = keys.find(k => k.key === STORAGE_KEYS);
      const raw = item && item.value;
      if (!raw) return null;
      try { return JSON.parse(raw); } catch (e) { return null; }
    }).catch(() => null);
  }

  function isAuthed() {
    return initialized;
  }

  /** Язык платформы VK или null. */
  function getLang() {
    return lang;
  }

  return {
    init,
    fullscreen,
    isAvailable,
    showInterstitial,
    showRewarded,
    cloudSave,
    cloudLoad,
    isAuthed,
    getLang,
  };

  // ===== Автоинициализация VK Bridge =====
  // На площадке VK Bridge должен вызывать VKWebAppInit как можно раньше,
  // иначе платформа не узнает о готовности приложения и покажет таймаут iframe.
  // Запускаем инициализацию сразу при загрузке скрипта (без ожидания игры).
  if (typeof vkBridge !== 'undefined') {
    init();
  }
})();