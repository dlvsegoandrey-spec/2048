'use strict';

/**
 * Обёртка над SDK Яндекс Игр.
 * - Инициализация SDK
 * - Показ рекламы (interstitial + rewarded)
 * - Лидерборды
 * - Облачные сохранения
 *
 * ВАЖНО: при запуске локально (без платформы Яндекс Игр) SDK
 * не доступен, и все методы gracefully деградируют в no-op.
 * Это позволяет тестировать игру в обычном браузере.
 */
const YandexSDK = (function () {
  let SDK = null;
  let player = null;
  let initialized = false;
  let authed = false;
  let lang = null;             // язык платформы ('ru', 'en', ...)
  let initedPromise = null;

  /** Флаг «мы на платформе Яндекс Игр» */
  function isAvailable() {
    return typeof YaGames !== 'undefined';
  }

  /**
   * Инициализация. Вызывать один раз при старте.
   * Возвращает Promise, который резолвится, даже если SDK нет.
   */
  function init(options) {
    if (initedPromise) return initedPromise;
    options = options || {};

    initedPromise = new Promise(resolve => {
      if (!isAvailable()) {
        // Нет SDK — локальная разработка
        initialized = false;
        resolve(false);
        return;
      }

      YaGames.init()
        .then(instance => {
          SDK = instance;
          initialized = true;
          // Запоминаем язык платформы (по умолчанию доступен в environment.i18n)
          try {
            lang = (SDK.environment && SDK.environment.i18n && SDK.environment.i18n.lang) || null;
          } catch (e) { lang = null; }
          return SDK.getPlayer({ scopes: false });
        })
        .then(p => {
          player = p;
          authed = true;
          resolve(true);
        })
        .catch(err => {
          // Плеер не доступен — не критично
          console.warn('Yandex SDK player error:', err);
          resolve(true);
        });
    });

    return initedPromise;
  }

  function fullscreen() {
    if (initialized && SDK && SDK.features && SDK.features.LoadingAPI) {
      try { SDK.features.LoadingAPI.ready(); } catch (e) {}
    }
  }

  /** Интерстициальная (полноэкранная) реклама. Возвращает Promise. */
  function showInterstitial() {
    if (!initialized || !SDK.adv) return Promise.resolve(false);
    return SDK.adv.showFullscreenAdv({
      callbacks: {
        onClose: () => {},
        onError: err => { console.warn('Ad error:', err); },
      },
    }).then(() => true).catch(() => false);
  }

  /** Наградная реклама. Возвращает Promise(true) при просмотре до конца. */
  function showRewarded() {
    if (!initialized || !SDK.adv) return Promise.resolve(false);
    return new Promise(resolve => {
      SDK.adv.showRewardedVideo({
        callbacks: {
          onRewarded: () => resolve(true),
          onClose: () => resolve(false),
          onError: err => { console.warn('Rewarded error:', err); resolve(false); },
        },
      });
    });
  }

  /* ---------------- ЛИДЕРБОРДЫ ---------------- */
  const LEADERBOARD_NAME = '2048HighScores';

  /** Установить результат игрока в лидерборд. */
  function setLeaderboardScore(score) {
    if (!initialized || !SDK.getLeaderboards) return Promise.reject(new Error('no lb'));
    return SDK.getLeaderboards()
      .then(lb => lb.setLeaderboardScore(LEADERBOARD_NAME, score))
      .catch(err => { console.warn('Leaderboard error:', err); throw err; });
  }

  /** Распаковка результатов лидерборда. dynamicRange — сколько записей вокруг игрока. */
  function getLeaderboardEntries(limit, aroundTop) {
    limit = limit || 10;
    aroundTop = aroundTop !== false;
    if (!initialized || !SDK.getLeaderboards) return Promise.resolve([]);
    return SDK.getLeaderboards()
      .then(lb => lb.getLeaderboardEntries(LEADERBOARD_NAME, {
        quantityTop: limit,
        includeUser: aroundTop,
        quantityAround: 5,
      }))
      .then(res => (res && res.entries) || [])
      .catch(() => []);
  }

  /* ---------------- СОХРАНЕНИЯ ---------------- */
  const DATA_FIELD = 'save2048';

  /** Сохранить состояние (облако). src — произвольный объект. */
  function cloudSave(src) {
    if (!player) return Promise.resolve(false);
    return player.setData({ [DATA_FIELD]: JSON.stringify(src) }, true)
      .then(() => true)
      .catch(() => false);
  }

  /** Загрузить состояние. Возвращает объект или null. */
  function cloudLoad() {
    if (!player) return Promise.resolve(null);
    return player.getData([DATA_FIELD])
      .then(data => {
        const raw = data && data[DATA_FIELD];
        if (!raw) return null;
        try { return JSON.parse(raw); } catch (e) { return null; }
      })
      .catch(() => null);
  }

  function isAuthed() {
    return authed;
  }

  /** Язык платформы (после init) или null, если недоступен. */
  function getLang() {
    return lang;
  }

  return {
    init,
    fullscreen,
    isAvailable,
    showInterstitial,
    showRewarded,
    setLeaderboardScore,
    getLeaderboardEntries,
    cloudSave,
    cloudLoad,
    isAuthed,
    getLang,
    LEADERBOARD_NAME,
  };
})();