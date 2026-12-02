import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  channelIdMatches,
  channelLink,
  DEFAULT_REQUIRED_CHANNEL_ID,
  DEFAULT_REQUIRED_CHANNEL_URL,
  parseRequiredChannels,
  shouldApproveJoin,
} from './channels.js';

describe('parseRequiredChannels', () => {
  it('returns nothing when the channel is not configured yet', () => {
    assert.deepEqual(parseRequiredChannels('', ''), []);
  });

  it('reads a public link into an @username', () => {
    assert.deepEqual(parseRequiredChannels('', 'https://t.me/damirtrading'), [
      { id: '@damirtrading', url: 'https://t.me/damirtrading' },
    ]);
  });

  it('keeps a private invite without inventing an id', () => {
    assert.deepEqual(parseRequiredChannels('', 'https://t.me/+AbCdEf'), [
      { id: '', url: 'https://t.me/+AbCdEf' },
    ]);
  });

  it('pairs ids and urls, and reuses a single url', () => {
    assert.deepEqual(
      parseRequiredChannels('@alpha, -100123', 'https://t.me/+one'),
      [
        { id: '@alpha', url: 'https://t.me/+one' },
        { id: '-100123', url: 'https://t.me/+one' },
      ],
    );
  });
});

describe('channel membership matching', () => {
  it('matches a numeric id and a username', () => {
    const chat = { id: -100123, username: 'DamirTrading' };
    assert.equal(channelIdMatches('-100123', chat), true);
    assert.equal(channelIdMatches('@damirtrading', chat), true);
    assert.equal(channelIdMatches('@other', chat), false);
  });

  it('builds a public link from an @id', () => {
    assert.equal(channelLink({ id: '@damirtrading', url: '' }), 'https://t.me/damirtrading');
    assert.equal(channelLink({ id: '-100', url: 'https://t.me/+abc' }), 'https://t.me/+abc');
  });
});

describe('configured private channel', () => {
  it('checks membership and approves join requests for the given channel', () => {
    const [channel] = parseRequiredChannels(DEFAULT_REQUIRED_CHANNEL_ID, DEFAULT_REQUIRED_CHANNEL_URL);
    assert.equal(channel.id, '-1005629715424');
    assert.equal(channelLink(channel), 'https://t.me/+Fqq5tEQM3fowOTI0');
    assert.equal(shouldApproveJoin({ id: -1005629715424 }, [channel], true), true);
    assert.equal(shouldApproveJoin({ id: -1001 }, [channel], true), false);
  });
});

describe('shouldApproveJoin', () => {
  it('approves every request until a channel id is configured', () => {
    const chat = { id: -100555, username: 'private' };
    assert.equal(shouldApproveJoin(chat, [], true), true);
    assert.equal(shouldApproveJoin(chat, [{ id: '', url: 'https://t.me/+abc' }], true), true);
  });

  it('approves only the configured channel once an id exists', () => {
    const channels = [{ id: '@damirtrading', url: 'https://t.me/damirtrading' }];
    assert.equal(shouldApproveJoin({ id: -100, username: 'damirtrading' }, channels, true), true);
    assert.equal(shouldApproveJoin({ id: -100, username: 'other' }, channels, true), false);
    assert.equal(shouldApproveJoin({ id: -100, username: 'damirtrading' }, channels, false), false);
  });
});
