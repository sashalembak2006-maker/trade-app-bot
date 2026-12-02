export type RequiredChannel = {
  id: string;
  url: string;
};

export const DEFAULT_REQUIRED_CHANNEL_ID = '-1005629715424';
export const DEFAULT_REQUIRED_CHANNEL_URL = 'https://t.me/+Fqq5tEQM3fowOTI0';

export type ChatRef = {
  id: number;
  username?: string;
};

function usernameFromUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/t(?:elegram)?\.me\/(\+|joinchat\/)/i.test(trimmed)) return '';
  const match = trimmed.match(/t(?:elegram)?\.me\/([A-Za-z0-9_]{3,})/i);
  if (!match) return '';
  if (match[1].toLowerCase() === 'joinchat') return '';
  return `@${match[1]}`;
}

export function parseRequiredChannels(idRaw = '', urlRaw = ''): RequiredChannel[] {
  const ids = idRaw.split(',').map((part) => part.trim()).filter(Boolean);
  const urls = urlRaw.split(',').map((part) => part.trim()).filter(Boolean);
  const count = Math.max(ids.length, urls.length);
  const channels: RequiredChannel[] = [];

  for (let i = 0; i < count; i += 1) {
    const url = urls[i] ?? urls[0] ?? '';
    const id = ids[i] || usernameFromUrl(url);
    if (!id && !url) continue;
    channels.push({ id, url });
  }

  return channels;
}

export function channelIdMatches(configured: string, chat: ChatRef): boolean {
  const ref = configured.trim();
  if (!ref) return false;
  if (ref === String(chat.id)) return true;
  const bare = ref.replace(/^@/, '').toLowerCase();
  const username = chat.username?.replace(/^@/, '').toLowerCase();
  return Boolean(username && bare === username);
}

export function channelLink(channel: RequiredChannel): string {
  if (channel.url) return channel.url;
  if (channel.id.startsWith('@')) return `https://t.me/${channel.id.slice(1)}`;
  return '';
}

/**
 * Approve when the bot is the channel admin.
 * A configured id list limits approval to those chats.
 * With no resolvable id (link not provided yet, or a private invite only),
 * every join request this bot receives is approved.
 */
export function shouldApproveJoin(chat: ChatRef, channels: RequiredChannel[], enabled: boolean): boolean {
  if (!enabled) return false;
  const known = channels.filter((channel) => channel.id);
  if (known.length === 0) return true;
  return known.some((channel) => channelIdMatches(channel.id, chat));
}
