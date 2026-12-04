'use strict';

/**
 * Универсальная прослойка (GameSDK), которая автоматически выбирает
 * подходящее SDK площадки:
 *   - Яндекс Игры  -> YandexSDK
 *   - VK Игры      -> VKSDK
 *   - локально     -> обратимый no-op (игра просто работает)
 *
 * Игра (main.js) обращается только к GameSDK и не знает, на какой
 * площадке она запущена. Это позволяет публиковать одну игру
 * и на Яндекс Игры, и на VK Игры без изменения игрового кода.
 */
const GameSDK = (function () {
  // Приоритет определения: сначала VK (vkBridge уникален для VK и точно есть на площадке),
  // затем Яндекс. Это важно: на площадке VK не должен выбираться yandex-бэкенд.
  function which() {
    if (VKSDK && VKSDK.isAvailable()) return 'vk';
    if (YandexSDK && YandexSDK.isAvailable()) return 'yandex';
    return 'local';
  }

  function impl() {
    switch (which()) {
      case 'yandex': return YandexSDK;
      case 'vk': return VKSDK;
      default: return null;
    }
  }

  return {
    /** Название площадки: 'yandex' | 'vk' | 'local' */
    which,
    isAvailable() { return which() !== 'local'; },

    init() {
      const sdk = impl();
      if (!sdk) return Promise.resolve(false);
      return sdk.init();
    },

    fullscreen() {
      const sdk = impl();
      if (sdk) { try { sdk.fullscreen(); } catch (e) {} }
    },

    showInterstitial() {
      const sdk = impl();
      if (!sdk) return Promise.resolve(false);
      return sdk.showInterstitial();
    },

    showRewarded() {
      const sdk = impl();
      if (!sdk) return Promise.resolve(false);
      return sdk.showRewarded();
    },

    cloudSave(src) {
      const sdk = impl();
      if (!sdk) return Promise.resolve(false);
      return sdk.cloudSave(src);
    },

    cloudLoad() {
      const sdk = impl();
      if (!sdk) return Promise.resolve(null);
      return sdk.cloudLoad();
    },

    isAuthed() {
      const sdk = impl();
      if (!sdk) return false;
      return sdk.isAuthed();
    },

    getLang() {
      const sdk = impl();
      if (!sdk) return null;
      return sdk.getLang();
    },
  };
})();