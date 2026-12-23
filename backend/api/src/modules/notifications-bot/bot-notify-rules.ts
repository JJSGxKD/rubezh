import { isNotificationKind, type NotificationKind } from "../notifications/notification-kinds.js";

/**
 * Какие уведомления дублируются в бота (docs/35-stage4-plan.md Р51, WP28) —
 * по выбору игрока и только тем, кому можно писать (§3.10). В бота идёт то,
 * что зовёт вернуться в игру: заявка и подарок друга, сообщение команды, а
 * ещё извинение за сбой оплаты и возврат звёзд (Р209) — это о деньгах игрока — и
 * закрытие месяца пасса: награды зачислены сами (T-0312) — и отчёт месяца учёта участнику проекта:
 * готов, выплачено, отозван (Р222, T-0469).
 * О выходе версии бот не пишет: она остаётся в ленте и «Что нового», о
 * крупных обновлениях команда пишет рассылкой (решение 06.10.2026).
 * Редкая добыча и возврат бустов случаются, пока игрок в игре, — писать о них
 * в бота незачем.
 *
 * Напоминания (`reminder: true`, tasks/T-0128) идут тем же путём, но под общими
 * правилами из настроек: включатель, тихие часы и одно окно на все виды.
 *
 * Умолчания повторяет клиент (`app-shell/src/state/bot-notifications.ts`):
 * расхождение ловит `scripts/test/account-settings-keys.test.ts`.
 */

export interface BotNotifyRule {
  /** ключ настройки аккаунта: игрок выбирает в настройках игры */
  setting: string;
  /** пока игрок не выбирал: то, что надоедает, выключено */
  byDefault: boolean;
  /** не чаще одного сообщения этого вида игроку за столько секунд; 0 — без потолка */
  throttleSec: number;
  /**
   * Напоминание (tasks/T-0128): работает, только пока включён `reminders.enabled`,
   * молчит в тихие часы, делит окно потолка с остальными напоминаниями
   * (`reminders.min-gap-hours`, вместо `throttleSec`) и уходит с кнопкой «Не напоминать».
   */
  reminder?: true;
}

export const BOT_NOTIFY: Partial<Record<NotificationKind, BotNotifyRule>> = {
  // Заявки приходят пачкой после поста в канале: одно сообщение в час зовёт
  // в игру, остальные ждут в ленте.
  friend_request: { setting: "bot.friendRequest", byDefault: true, throttleSec: 3_600 },
  // Подарок каждый день от каждого друга — это уже спам: выключен, пока игрок
  // не попросит, и даже тогда не чаще раза в сутки.
  friend_gift: { setting: "bot.friendGift", byDefault: false, throttleSec: 86_400 },
  // Сообщение команды редкое и адресное: потолка нет.
  team_message: { setting: "bot.teamMessage", byDefault: true, throttleSec: 0 },
  // Извинение за сбой оплаты и возврат звёзд (Р209): о деньгах, редкое и адресное — как
  // сообщение команды, не напоминание: тихие часы и потолок «со звуком» его не держат.
  purchase_support: { setting: "bot.teamMessage", byDefault: true, throttleSec: 0 },
  // Пасс месяца закрыт, награды уже на счёте (T-0312): раз в месяц и адресно, поэтому тот же ключ
  // игрока, что у сообщения команды, и без потолка. Свой ключ — отдельным решением владельца.
  pass_closed: { setting: "bot.teamMessage", byDefault: true, throttleSec: 0 },
  // Отчёт месяца готов, выплачено, отчёт отозван (Р222, T-0469): о деньгах участника проекта, редкое и адресное —
  // тот же ключ игрока, что у сообщения команды, и без потолка. Свой ключ — отдельным решением владельца.
  finance_report: { setting: "bot.financeReports", byDefault: true, throttleSec: 0 },
  finance_payout: { setting: "bot.financeReports", byDefault: true, throttleSec: 0 },
  // Три напоминания — один ключ игрока и одно окно потолка на все: одно сообщение
  // в сутки, как бы ни совпали виды. Умолчание «включено»: писать можно только тому,
  // кто сам разрешил боту, а каждое сообщение несёт кнопку выхода.
  season_overtaken: { setting: "bot.reminders", byDefault: true, throttleSec: 0, reminder: true },
  season_closing: { setting: "bot.reminders", byDefault: true, throttleSec: 0, reminder: true },
  daily_reward_ready: { setting: "bot.reminders", byDefault: true, throttleSec: 0, reminder: true },
};

export function botRuleOf(kind: string): BotNotifyRule | undefined {
  return isNotificationKind(kind) ? BOT_NOTIFY[kind] : undefined;
}

/**
 * Темп дубля на всю очередь и все реплики. Рядом идут рассылки — 25 в секунду
 * у Telegram (`telegram-messenger.ts`), вместе — под общим потолком площадки.
 */
export const BOT_NOTIFY_PER_SEC = 5;
