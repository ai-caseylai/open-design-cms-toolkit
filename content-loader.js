/**
 * Open Design CMS — Content Loader
 *
 * Loads CMS-edited content JSON files and merges them into the
 * existing translations object. Place this script AFTER the
 * `var translations = {...}` definition.
 *
 * Setup: Just add this file to your Pages deployment and include
 * it in your HTML after the translations object.
 *
 * No build step needed — just drop this file into your project.
 */

(function() {
  var API = window.CMS_API_URL || '/content';

  function merge(target, source) {
    for (var key in source) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        if (!target[key]) target[key] = {};
        merge(target[key], source[key]);
      } else {
        target[key] = source[key];
      }
    }
  }

  var langs = ['zh-TW', 'en'];
  var loaded = 0;

  function tryInit() {
    loaded++;
    if (loaded >= langs.length) {
      // Re-apply translations with merged content
      if (typeof applyTranslations === 'function') {
        var current = localStorage.getItem('lang') || 'zh-TW';
        applyTranslations(current);
      }
    }
  }

  langs.forEach(function(lang) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', API + '/' + lang + '.json', true);
    xhr.timeout = 5000;
    xhr.onload = function() {
      if (xhr.status === 200) {
        try {
          var data = JSON.parse(xhr.responseText);
          if (data.content) data = JSON.parse(data.content);
          merge(translations[lang], data);
        } catch(e) {}
      }
      tryInit();
    };
    xhr.onerror = tryInit;
    xhr.ontimeout = tryInit;
    xhr.send();
  });
})();
