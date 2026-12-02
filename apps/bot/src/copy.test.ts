import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { copy } from './copy.js';
import { LANGS, LANG_BUTTONS, clip, isLang, langFromTelegram, withLang } from './languages.js';

const NAME = 'PRIME TRADE BOT';
const BUTTONS = [
  'btnSubscribe',
  'btnCheck',
  'btnInstruction',
  'btnReviews',
  'btnSupport',
  'btnLanguage',
  'btnSignal',
  'btnOpenApp',
  'btnRegister',
  'btnDeposit',
] as const;

describe('bot copy', () => {
  it('keeps every language inside Telegram limits', () => {
    const heard = new Set<string>();
    for (const lang of LANGS) {
      const text = copy[lang];
      assert.ok(text.short(NAME).length <= 120, `${lang} short`);
      assert.ok(text.about(NAME).length <= 512, `${lang} about ${text.about(NAME).length}`);
      assert.ok(text.welcome(NAME).length <= 1024, `${lang} welcome`);
      assert.ok(text.subscribe(NAME).length <= 1024, `${lang} subscribe`);
      assert.ok(text.language(NAME).length <= 1024, `${lang} language`);
      assert.ok(text.instruction('100').length <= 1024, `${lang} instruction`);
      assert.ok(text.subscribeMissing.length <= 200, `${lang} alert`);
      assert.ok(text.langSaved.length <= 200, `${lang} toast`);
      for (const key of BUTTONS) {
        assert.ok(text[key].length > 0 && text[key].length <= 64, `${lang} ${key}`);
      }
      assert.equal(heard.has(text.depositHeard), false, `${lang} deposit phrase collides`);
      heard.add(text.depositHeard);
    }
  });

  it('offers the same languages on the buttons', () => {
    assert.deepEqual(LANG_BUTTONS.map((item) => item.code), [...LANGS]);
    for (const item of LANG_BUTTONS) {
      assert.equal(isLang(item.code), true);
      assert.ok(item.label.length <= 64);
    }
  });
});

describe('language helpers', () => {
  it('maps Telegram codes and keeps an unknown phone on Ukrainian', () => {
    assert.equal(langFromTelegram('uk'), 'uk');
    assert.equal(langFromTelegram('ua'), 'uk');
    assert.equal(langFromTelegram('pt-BR'), 'pt');
    assert.equal(langFromTelegram('zh'), 'uk');
    assert.equal(isLang(''), false);
    assert.equal(isLang('ru'), true);
  });

  it('passes the chosen language into the mini app url', () => {
    assert.equal(withLang('https://app.example/trade', 'de'), 'https://app.example/trade?lang=de');
    assert.equal(withLang('https://app.example/trade?x=1', 'en'), 'https://app.example/trade?x=1&lang=en');
  });

  it('clips on UTF-16 length', () => {
    assert.equal(clip('abcdef', 4), 'abc…');
    assert.equal(clip('абв', 3), 'абв');
  });
});
