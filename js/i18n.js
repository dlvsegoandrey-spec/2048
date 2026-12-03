'use strict';

/**
 * Локализация игры. Файл должен подключаться ДО main.js.
 *
 * Логика определения языка:
 *   1. Если доступен SDK Яндекса — берём язык платформы (ysdk.environment.i18n.lang).
 *   2. Иначе — язык браузера (navigator.language).
 *   3. Если язык русский (содержит 'ru') — 'ru', иначе — 'en'.
 */
const I18n = (function () {
  const LOCALES = {
    ru: {
      // Статичные элементы страницы
      title: '2048',
      score: 'СЧЁТ',
      best: 'РЕКОРД',
      newGame: 'Новая игра',
      soundOn: '🔇 Звук',
      soundOff: '🔊 Звук: выкл',
      hint: 'Управление: стрелки / мышь / свайпы',
      // Окно проигрыша
      gameOver: 'Игра окончена',
      scoreLabel: 'Счёт: ',
      // Наградная реклама
      watchRewarded: '🎬 Смотреть рекламу и продолжить',
      rewardNotWatched: 'Реклама не досмотрена. Попробуй ещё раз или начни новую игру.',
      // Победа
      winTitle: 'Победа! Ты набрал 2048! 🎉',
    },
    en: {
      title: '2048',
      score: 'SCORE',
      best: 'BEST',
      newGame: 'New Game',
      soundOn: '🔇 Sound',
      soundOff: '🔊 Sound: off',
      hint: 'Controls: arrows / mouse / swipe',
      gameOver: 'Game Over',
      scoreLabel: 'Score: ',
      watchRewarded: '🎬 Watch ad to continue',
      rewardNotWatched: 'Ad was not watched. Try again or start a new game.',
      winTitle: 'You win! You reached 2048! 🎉',
    },
  };

  let currentLang = 'en';
  let dict = LOCALES.en;

  /** Читает параметр ?lang= из адресной строки (для ручного теста локализаций). */
  function langFromUrl() {
    try {
      const m = /[?&]lang=([^&]+)/.exec(window.location.search);
      if (m) return decodeURIComponent(m[1]);
    } catch (e) { /* ignore */ }
    return null;
  }

  /**
   * Установить и определить язык.
   * Приоритет: 1) URL-параметр ?lang=  2) язык платформы SDK  3) язык браузера.
   * @param {string|null} platformLang — язык от SDK Яндекса (может быть null).
   */
  function setLanguage(platformLang) {
    // Берём первый попавшийся источник языка в порядке приоритета
    const raw = langFromUrl() || platformLang || (() => {
      try { return (navigator.language || navigator.userLanguage || ''); }
      catch (e) { return ''; }
    })();
    // empty/null -> 'en' (не-русский), 'ru...' -> 'ru'
    const detected = (raw && raw.indexOf('ru') === 0) ? 'ru' : 'en';
    currentLang = detected;
    dict = LOCALES[detected];
    return currentLang;
  }

  /** Возвращает переведённую строку по ключу. */
  function t(key) {
    return dict[key] !== undefined ? dict[key] : (LOCALES.en[key] !== undefined ? LOCALES.en[key] : key);
  }

  /** Текущий язык. */
  function lang() {
    return currentLang;
  }

  return { setLanguage, t, lang };
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = I18n;
}