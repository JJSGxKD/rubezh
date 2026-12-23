// Общие типы для всего монорепо.
// См. docs/01-tech-stack.md §1 и §4 — почему core-game не знает о платформе,
// а всё общение идёт через PlatformAdapter.

export type Platform = "telegram" | "max" | "vk" | "web";

export interface UserContext {
  id: string;
  platform: Platform;
  displayName: string;
  /** null, если платформа не отдаёт фото — см. docs/08-web-and-identity.md §4 */
  avatarUrl: string | null;
  /** только для telegram/web, см. docs/01-tech-stack.md §7 */
  locale?: string;
}

/**
 * Чем кончилось окно оплаты площадки. Это подсказка, а не факт оплаты: право
 * на покупку выдаёт сервер по подтверждению от площадки
 * (docs/34-stage3-plan.md, Р13).
 *
 * - `paid` — площадка говорит, что оплачено; `pending` — оплата ещё идёт;
 * - `cancelled` — игрок закрыл окно; `failed` — оплата не прошла;
 * - `unsupported` — окна нет: открыто вне клиента или клиент слишком старый.
 */
export type InvoiceStatus = "paid" | "pending" | "cancelled" | "failed" | "unsupported";

/**
 * Виды тактильного отклика — по возможностям Telegram: удар разной силы
 * (`light`…`heavy`, `soft`, `rigid`), уведомление (`success`, `warning`,
 * `error`) и щелчок выбора (`selection`). Площадка без такого вида берёт
 * ближайший или молчит.
 */
export type HapticType =
  | "light"
  | "medium"
  | "heavy"
  | "soft"
  | "rigid"
  | "selection"
  | "success"
  | "warning"
  | "error";

/**
 * Что показать — ровно то, что выдал сервер (docs/35-stage4-plan.md WP12,
 * «Стык с клиентом»). Адаптер знает сети и их SDK, но не места и не
 * награды: какую сеть и блок показать, решил сервер, награду выдаёт хозяин
 * места по сессии показа.
 */
export interface AdShowRequest {
  /** сеть из выдачи сервера: `adsgram`, `richads`, `taddy` */
  network: string;
  /** блок в кабинете сети; `null` — показ по ключам сети */
  blockId: string | null;
  format: "rewarded" | "interstitial" | "task";
  /** публичные ключи сети — `pubId`, `appId`: их ждёт SDK */
  keys: Readonly<Record<string, string>>;
  /**
   * Тестовые показы сети. Решает сервер, а не сборка: в боевом режиме
   * показы в отладке не засчитываются и выплат нет
   * (docs/33-telegram-mini-app-pitfalls.md §6), а включить их на время
   * проверки команда должна без релиза.
   */
  debug?: boolean;
  /**
   * Сколько показ может готовиться — грузить скрипт сети, — мс. Задан, когда
   * показа ждёт старт забега (межстраничная, docs/35-stage4-plan.md WP12,
   * часть 10): не успел — отказ `late`, а скрипт догружается для следующего
   * показа. Не задан — ждём, сколько нужно.
   */
  readyWithinMs?: number;
}

/**
 * Почему показа не было — кодом для воронки (`/ads/sessions/{id}/result`):
 * `no_fill` — у сети нет рекламы для игрока, это не поломка; `busy` — уже
 * идёт другой показ; `unsupported` — сеть или формат адаптеру незнакомы;
 * `misconfigured` — у сети нет нужного ключа; `load_failed` — скрипт сети
 * не загрузился; `timeout` — SDK не ответил; `late` — показ не успел к своему
 * сроку (`readyWithinMs`), и забег начался без него.
 */
export type AdFailureReason = "no_fill" | "sdk_error" | "load_failed" | "timeout" | "busy" | "unsupported" | "misconfigured" | "late";

/**
 * Чем кончился показ: `completed` — SDK подтвердил досмотр (у межстраничной
 * — показ), `closed` — игрок закрыл раньше, без награды и без повтора,
 * `failed` — показа не было, и сервер может предложить следующую сеть.
 */
export type AdShowOutcome = { kind: "completed" } | { kind: "closed" } | { kind: "failed"; reason: AdFailureReason };

/**
 * Сеть, чей SDK поднимается у игрока при запуске для учёта аудитории
 * (docs/35-stage4-plan.md Р78): какая и с какими публичными ключами —
 * решает сервер (`GET /api/v1/ads/networks`).
 */
export interface AdNetworkSetup {
  network: string;
  keys: Readonly<Record<string, string>>;
}

/**
 * Объявление, которое рисует наш рекламный блок (Р78): его отдаёт сеть с API
 * через сервер, а позже — и своя прямая реклама. Адреса — только https,
 * их проверил сервер.
 */
export interface AdCreative {
  /** идентификатор у сети — по нему сервер сообщает ей показ */
  id: string;
  title: string | null;
  description: string | null;
  text: string | null;
  image: string | null;
  icon: string | null;
  /** надпись на кнопке; `null` — своя у оболочки */
  button: string | null;
  link: string;
  /** чья реклама — для пометки «Реклама»: рекламодатель или сама сеть */
  advertiser: string;
}

/**
 * Задание рекламной сети во вкладке «Партнёры» (docs/35-stage4-plan.md
 * WP13, часть 6). Само задание — иконку, заголовок, переход и проверку —
 * рисует SDK сети, а награду и кнопки даёт оболочка своими узлами: адаптер
 * вставляет элемент сети в `host` и раскладывает узлы по её слотам. Какую
 * сеть и блок показать, решил сервер; награду он же даёт по подтверждению
 * сети, и `done` лишь говорит оболочке обновить экран.
 */
export interface NetworkTaskMount {
  /** сеть из ответа сервера: `adsgram` */
  network: string;
  /** блок в кабинете сети: `task-123` */
  blockId: string | null;
  /** тестовые задания сети — решает сервер, как у показа */
  debug?: boolean;
  /** куда вставить элемент сети */
  host: HTMLElement;
  /** узлы оболочки: награда, «Перейти», «Забрать», «Готово» */
  parts: Readonly<Record<NetworkTaskPart, HTMLElement>>;
  /** как строка выглядит — значениями CSS из токенов оболочки; адаптер переводит их в настройки сети */
  look: NetworkTaskLook;
  onState(state: NetworkTaskState): void;
}

export type NetworkTaskPart = "reward" | "open" | "claim" | "done";

/** Размеры строки задания — те же, что у строк своих заданий. */
export interface NetworkTaskLook {
  fontSize: string;
  iconSize: string;
  iconRadius: string;
  /** между иконкой и заголовком */
  gap: string;
  /** под кнопку «Перейти» и «Забрать» */
  buttonWidth: string;
}

/**
 * `ready` — задание на экране; `empty` — у сети нет задания для игрока, это
 * не поломка; `failed` — скрипт или SDK отказали; `done` — сеть засчитала
 * выполнение; `stale` — приложение открыто слишком долго, и сеть новых
 * заданий не даёт до перезапуска.
 */
export type NetworkTaskState =
  | { kind: "ready" }
  | { kind: "empty" }
  | { kind: "failed"; reason: AdFailureReason }
  | { kind: "done" }
  | { kind: "stale" };

export interface NetworkTaskHandle {
  /** убрать элемент сети и её слушатели; узлы оболочки остаются оболочке */
  unmount(): void;
}

/**
 * Задание ленты сети (WP13, часть 6): строку рисует оболочка по данным
 * сервера, а переход у сети свой — адрес сети отдаёт адрес перехода, и
 * просить его должен клиент игрока, а не наш сервер: переход сеть считает
 * по адресу и браузеру игрока.
 */
export interface NetworkTaskLink {
  /** сеть из ответа сервера: `taddy` */
  network: string;
  /** адрес сети из ленты — только https */
  link: string;
}

/** Чем кончилось открытие: `opened` — площадка открыла переход; `failed` — сеть не отдала адрес или сеть незнакома. */
export type NetworkTaskOpen = "opened" | "failed";

/**
 * Единый интерфейс платформенного адаптера.
 * core-game и оболочка работают только через него и ничего не знают о
 * конкретной платформе. См. docs/01-tech-stack.md §1.
 */
export interface PlatformAdapter {
  init(): Promise<UserContext>;
  /**
   * Открыть счёт, который выставил сервер: в Telegram — ссылка на счёт Stars.
   * Цену назначает сервер, адаптер её не знает (docs/34-stage3-plan.md, Р5.1).
   * Нет метода — площадка оплату не умеет, и оболочка покупку не предлагает.
   */
  openInvoice?(url: string): Promise<InvoiceStatus>;
  /**
   * Открыть внешнюю ссылку — канал проекта из задания, страницу партнёра.
   * Ссылку своей площадки адаптер открывает внутри её клиента, не закрывая
   * игру. Нет метода — оболочка открывает ссылку браузером.
   */
  openLink?(url: string): void;
  share(payload: SharePayload): void;
  /**
   * Пригласить в игру: системный выбор чата площадки, а где его нет — копия
   * ссылки. Без награды: приглашение на плейтест, не реферальная программа
   * (docs/23-referral-and-partner-program.md).
   */
  invite(invite: InvitePayload): Promise<InviteResult>;
  /**
   * Какими ещё способами площадка умеет позвать друга — по возможностям
   * клиента, а не по имени площадки: старый клиент Telegram подготовленных
   * сообщений не знает (docs/35-stage4-plan.md Р63). Нет метода — никакими.
   */
  inviteMethods?(): InviteMethods;
  /**
   * Отправить сообщение, которое заранее подготовил бот площадки: площадка
   * открывает выбор чата, пишет игрок. Id выдаёт сервер
   * (`POST /api/v1/friends/invite-message`).
   */
  sharePreparedMessage?(messageId: string): Promise<InviteResult>;
  /** Текст в буфер обмена средствами площадки; `false` — не дала. Нет метода — буфер браузера. */
  copyText?(text: string): Promise<boolean>;
  /** Попросить у игрока разрешение, чтобы бот мог ему писать. Нет метода — площадка так не умеет. */
  requestBotMessages?(): Promise<"allowed" | "declined" | "unavailable">;
  /**
   * Подписанные данные запуска для сервера — в Telegram строка `initData`.
   * Сервер проверяет подпись и узнаёт по ней игрока; `null` — площадка их не
   * даёт (обычный браузер, dev), и сервер игрока не узнает.
   */
  signedLaunchData(): string | null;
  /**
   * Какой клиент площадки открыл игру — для статистики устройств плейтеста
   * и отчётов производительности. `null` в полях — площадка не сообщила.
   */
  clientInfo(): PlatformClientInfo;
  haptic(type: HapticType): void;
  /**
   * Возможности интерфейса площадки: отступы безопасной зоны, полноэкранный
   * режим, кнопки «назад» и «настройки», свайпы, активность приложения
   * (docs/27-design-system-and-app-shell.md §5.2).
   *
   * Обязателен, а не опционален: оболочка должна получить одинаковый набор от
   * любой площадки. Там, где площадка чего-то не умеет, адаптер возвращает
   * честные умолчания — заглушка лучше проверки `if (adapter.ui)` в каждом
   * компоненте.
   */
  ui: PlatformUi;
  /**
   * Имя и аватар из параметров запуска — **только для отображения**. Это не
   * проверенная личность: подпись `initData` проверяется на бэкенде, и до
   * этапа 3 этого не происходит вовсе (docs/08-web-and-identity.md §4).
   */
  displayUser: DisplayUser | null;
  /**
   * Показ рекламы сети. Нет метода — площадка рекламу сетей не показывает:
   * оболочка не рисует кнопку «за рекламу», а VIP получает награду без
   * ролика с сервера и без адаптера (docs/01-tech-stack.md §6).
   */
  showAd?(request: AdShowRequest): Promise<AdShowOutcome>;
  /**
   * Поднять SDK сетей для учёта аудитории (Р78). Зовётся в простое после
   * первого кадра главной; отказ чужого SDK игре не мешает и наружу не
   * бросается. Нет метода — площадка таких сетей не знает.
   */
  prepareAds?(networks: readonly AdNetworkSetup[]): Promise<void>;
  /**
   * Поставить задание рекламной сети в строку оболочки (WP13, часть 6).
   * Ручка приходит, когда код заданий загружен; исход — через `onState`,
   * всегда: незнакомая сеть — `failed` `unsupported`. Нет метода — площадка
   * заданий сетей не показывает, и строки сети у игрока нет.
   */
  mountNetworkTask?(mount: NetworkTaskMount): Promise<NetworkTaskHandle>;
  /**
   * Открыть задание ленты сети: спросить у сети адрес перехода и открыть
   * его так же, как любую внешнюю ссылку площадки. Не бросает: отказ —
   * `failed`. Нет метода — площадка заданий ленты не показывает.
   */
  openNetworkTask?(task: NetworkTaskLink): Promise<NetworkTaskOpen>;
  /** опционально — площадка может не дать хранилища, см. KeyValueStorage */
  storage?: KeyValueStorage;
}

/** Отписка от события площадки. */
export type Unsubscribe = () => void;

export interface DisplayUser {
  displayName: string;
  avatarUrl: string | null;
}

/** Отступы безопасной зоны в CSS-пикселях. */
export interface SafeAreaInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** Полноэкранный режим или обычный — выбор игрока (решение Р15). */
export type ScreenMode = "fullscreen" | "normal";

export interface ViewportState {
  width: number;
  /**
   * Стабильная высота вьюпорта в CSS-пикселях — от площадки, а не `100vh`:
   * во WebView iOS `100vh` включает зону под панелями, и нижняя кнопка
   * уезжает за край (docs/27-design-system-and-app-shell.md §5.1).
   */
  height: number;
  /**
   * Развёрнуто ли приложение на полную высоту. В компактном режиме забег
   * непригоден — вместо него экран с просьбой развернуть.
   */
  expanded: boolean;
}

export interface ThemeColors {
  header: string;
  background: string;
  bottomBar: string;
}

/**
 * Возможности интерфейса площадки.
 *
 * Оболочка знает только этот набор и никогда не обращается к SDK площадки
 * напрямую — иначе она становится телеграм-оболочкой, и портирование на MAX
 * превращается в её переписывание (docs/27-design-system-and-app-shell.md §2).
 *
 * Свойства читаются как текущее состояние, подписки сообщают об изменениях.
 * Каждая подписка возвращает функцию отписки: оболочка монтирует и
 * размонтирует экраны, и подписка без отписки — утечка на каждом переходе.
 */
/**
 * Полоса кнопок площадки поверх приложения (Telegram во весь экран: «Закрыть»
 * и меню). Числа — CSS-пиксели от верха окна: `top` — где полоса начинается
 * (под системной зоной), `height` — её высота.
 */
export interface ButtonBar {
  top: number;
  height: number;
}

export interface PlatformUi {
  /**
   * Подготовить возможности площадки: смонтировать SDK, подписаться на
   * события. До её завершения остальные свойства отдают честные умолчания, а
   * не врут: оболочка зовёт `ready()` на экране загрузки и только потом
   * показывает интерфейс. Повторный вызов ничего не делает.
   *
   * Не бросает: площадка недоступна — работаем в браузерном режиме, а не
   * падаем белым экраном.
   */
  ready(): Promise<void>;
  /** умеет ли клиент полноэкранный режим; нет — переключатель неактивен */
  readonly supportsFullscreen: boolean;
  /** умолчание площадки: fullscreen на телефонах, обычный на десктопе (Р15) */
  readonly defaultScreenMode: ScreenMode;
  readonly screenMode: ScreenMode;
  /** Возвращает режим, который получился: клиент вправе отказать. */
  setScreenMode(mode: ScreenMode): Promise<ScreenMode>;
  onScreenModeChange(handler: (mode: ScreenMode) => void): Unsubscribe;

  readonly insets: SafeAreaInsets;
  onInsetsChange(handler: (insets: SafeAreaInsets) => void): Unsubscribe;

  /**
   * Полоса кнопок площадки поверх приложения; `null` — её нет. Нет свойства —
   * площадка полосы не знает (VK, MAX, браузер), оболочка читает его как
   * `null`. Объект остаётся тем же, пока полоса не изменилась. Отступы
   * `insets` от неё не зависят (счётчик онлайна, Р107).
   */
  readonly buttonBar?: ButtonBar | null;
  /** Нет метода — полоса не меняется. */
  onButtonBarChange?(handler: (bar: ButtonBar | null) => void): Unsubscribe;

  readonly viewport: ViewportState;
  onViewportChange(handler: (viewport: ViewportState) => void): Unsubscribe;
  /** развернуть приложение из компактного режима на полную высоту */
  expand(): void;

  /** `null` — кнопку спрятать. Связана со стеком экранов оболочки */
  setBackButton(handler: (() => void) | null): void;
  setSettingsButton(handler: (() => void) | null): void;

  /**
   * Вертикальные свайпы на время забега выключаются: движение пальцем вниз по
   * джойстику иначе сворачивает приложение.
   */
  setVerticalSwipesEnabled(enabled: boolean): void;
  /** подтверждение закрытия — включено в забеге, выключено в меню */
  setClosingConfirmation(enabled: boolean): void;

  readonly isActive: boolean;
  onActiveChange(handler: (active: boolean) => void): Unsubscribe;

  /**
   * Цвета шапки, фона и нижней панели — из наших токенов, а не из темы
   * площадки: игра выглядит одинаково у всех, и при открытии не мигает чужой
   * цвет (docs/27-design-system-and-app-shell.md §4.1).
   */
  applyThemeColors(colors: ThemeColors): void;
}

export interface PlatformClientInfo {
  /** клиент площадки: в Telegram — android, ios, tdesktop, macos, weba… */
  platform: string | null;
  /** версия API клиента площадки */
  version: string | null;
  /**
   * Язык и премиум игрока со слов клиента — подсказка сети с API для подбора
   * рекламы (docs/35-stage4-plan.md Р78). Площадка, которая их не знает, —
   * без полей.
   */
  language?: string | null;
  premium?: boolean | null;
}

export interface InvitePayload {
  /** ссылка на игру внутри площадки */
  url: string;
  /** текст, который уйдёт вместе со ссылкой */
  text: string;
}

/**
 * `shared` — открыт выбор чата или сообщение отправлено, `copied` — ссылка в
 * буфере, `cancelled` — игрок сам закрыл окно, `unavailable` — не вышло.
 */
export type InviteResult = "shared" | "copied" | "cancelled" | "unavailable";

export interface InviteMethods {
  /** сообщение, подготовленное ботом, — с кнопкой в игру */
  preparedMessage: boolean;
}

export interface SharePayload {
  runScore: number;
  runDurationSec: number;
  imageUrl?: string;
}

/**
 * Хранилище «ключ — значение» на устройстве: локальный рекорд, настройки,
 * `installId` (docs/27-design-system-and-app-shell.md §7).
 *
 * Порт, а не прямой `localStorage`: на iOS он теряется вместе с данными сайта,
 * и Telegram-адаптер должен уметь переехать на `DeviceStorage` площадки, не
 * трогая ни оболочку, ни движок. Методы синхронные и ничего не бросают —
 * в приватном режиме и при переполнении реализация возвращает `null` и молча
 * пропускает запись: потерянный рекорд не стоит упавшего запуска.
 */
export interface KeyValueStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

// --- Контент как данные, см. docs/01-tech-stack.md §9 ---

/**
 * Параметры паттернов, которые крутит геймдизайнер. Всё, что не задано в
 * контенте, берётся из умолчаний паттерна в core-game.
 *
 * Расстояния и скорости — в игровых единицах, как `speed` врага; время — в
 * секундах. Ключ карты — имя паттерна: так TypeScript не даст положить врагу
 * параметр чужого паттерна, а опечатка в имени параметра видна сразу, а не
 * через молча проигнорированное значение.
 */
export interface EnemyPatternParams {
  swarm: Record<string, never>;
  chase: {
    /** насколько быстро доворачивает к игроку, доля скорости в секунду */
    steeringPerSec?: number;
  };
  dash: {
    /** с какого расстояния до игрока начинается подготовка рывка */
    triggerDistance?: number;
    /** сколько враг стоит и мигает перед рывком — время игрока на реакцию */
    telegraphSec?: number;
    dashSpeed?: number;
    dashDurationSec?: number;
    /** передышка после рывка, пока враг снова не пойдёт на игрока */
    recoverSec?: number;
  };
  orbit: {
    /** радиус кольца, на которое враг выходит вокруг игрока */
    orbitRadius?: number;
    /** на сколько кольцо сужается за секунду */
    shrinkPerSec?: number;
    /** радиус, дальше которого кольцо не сужается; 0 — до касания */
    minRadius?: number;
  };
  exploder: {
    /** с какого расстояния до игрока загорается фитиль */
    triggerDistance?: number;
    fuseSec?: number;
    blastRadius?: number;
  };
  splitter: {
    /**
     * На кого распадается при смерти. Список, а не один тип: матрёшка
     * рассыпается разными тварями, и каждая следующая ступень — свой бой, а не
     * та же толпа помельче.
     *
     * Потомок сам может быть делящимся, но цепочка обязана кончаться: глубина
     * ограничена, а кольцо «А делится на Б, Б делится на А» запрещено — иначе
     * один выстрел множит популяцию до конца пула.
     */
    children: { enemy: string; count?: number }[];
  };
  rush: {
    /**
     * На сколько секунд хода игрока рой берёт упреждение: он целится не туда,
     * где игрок сейчас, а туда, где тот окажется. Ноль — бежит в текущую
     * точку и почти всегда проходит за спиной.
     */
    leadSec?: number;
    /**
     * Сколько рой бежит по прямой, прежде чем снова прицелиться. Он не
     * преследует: пробежал — и уносится дальше, пока не зайдёт на новый круг.
     */
    runSec?: number;
  };
  /** Страж кольца держит место в строю; числа кольца — у события таймлайна, а не у врага. */
  cordon: Record<string, never>;
  /** Неубиваемый преследователь (Р205): числа тела — `core-game/src/content/stalker.ts`, а не у врага. */
  stalker: Record<string, never>;
}

export type EnemyPattern = keyof EnemyPatternParams;

/**
 * Опрос обратной связи (docs/29-admin-panel.md §6). Список общий для клиента
 * и сервера: клиент рисует по нему кнопки и берёт тексты по ключам, сервер
 * проверяет, что пришло ровно это. Свободный текст — отдельным полем.
 *
 * Вопросов немного и они короткие: длинная анкета в игре не заполняется.
 */
export const FEEDBACK_QUESTIONS = [
  { id: "difficulty", options: ["easy", "fine", "hard"] },
  { id: "liked", options: ["fight", "upgrades", "look", "nothing"] },
  { id: "keepPlaying", options: ["yes", "maybe", "no"] },
] as const;

export type FeedbackQuestionId = (typeof FEEDBACK_QUESTIONS)[number]["id"];

/** Ответы: вопрос → выбранный вариант. Пропущенный вопрос просто отсутствует. */
export type FeedbackAnswers = Partial<Record<FeedbackQuestionId, string>>;

/** Потолок свободного текста: столько же, сколько держит колонка в базе. */
export const FEEDBACK_TEXT_MAX = 2000;

export type EnemyRank = "elite" | "boss";

/**
 * Стихии урона (docs/35-stage4-plan.md, §3.3, Р24): четыре поверх
 * физического. Новая стихия — строка здесь и одно состояние в
 * `core-game/src/game/sim/elements.ts`, без правки остального.
 */
export const ELEMENTS = ["physical", "fire", "cold", "lightning", "poison"] as const;

export type ElementId = (typeof ELEMENTS)[number];

/** Стихии, у которых есть состояние и сопротивление, — всё, кроме физического. */
export type StatusElement = Exclude<ElementId, "physical">;

/**
 * След врага: за ним на земле остаются лужи (`sim/hazards.ts`, Р157). Задаётся
 * данными любому паттерну; стихия лужи — `element` врага, шанс состояния — его
 * `statusChance`. Коридоры проверяет тест контента.
 */
export interface EnemyTrailDef {
  /** как часто враг оставляет лужу, секунды его жизни; первая — через столько же после появления (0,5…5) */
  everySec: number;
  /** радиус лужи в игровых единицах (12…60) */
  radius: number;
  /** сколько лужа живёт, секунды (1…8) */
  lifeSec: number;
  /** урон игроку в луже в секунду (1…20); бьёт тиками по полсекунды */
  damagePerSec: number;
}

interface EnemyDefBase {
  id: string;
  hp: number;
  speed: number;
  /** урон касанием, взрывом или снарядом — в зависимости от паттерна */
  damage: number;
  /** опыт за убийство: кристалл такой ценности остаётся на месте смерти */
  xp: number;
  /**
   * Стоимость угрозы: сколько «бюджета» отрезка таймлайна съедает один такой
   * враг. Директор спавна выпускает столько врагов, сколько влезает в бюджет,
   * поэтому дорогой враг приходит реже дешёвого при той же сложности.
   *
   * Не задана — считается по формуле из hp, урона и скорости
   * (`defaultThreat` в core-game): новому врагу не нужно сразу знать про
   * бюджет, а когда умолчание не устроило — число ставится руками.
   */
  threat?: number;
  /**
   * Ранг врага. Не задан — обычный.
   *
   * Ранг умножает радиус паттерна, а не выбирает размер: элита крупнее и
   * светлее обычного врага — неотличимые на глаз танк и элитный танк читаются
   * как дефект. Босс крупнее элиты, и у него на экране висит полоса здоровья:
   * бой с ним — отдельное событие забега, а не очередной крепкий враг в толпе.
   *
   * И элита, и босс приходят **только событием** таймлайна в назначенную
   * минуту и в обычный поток не попадают.
   */
  rank?: EnemyRank;
  /**
   * Множитель радиуса поверх радиуса паттерна и ранга, от 0,7 до 2,5; не
   * задан — 1. Радиус и хитбокс, и рисунок: крупнее — дольше бить и труднее
   * обойти, мельче — легче промахнуться. Нужен, когда рисунок врага не
   * совпадает с размером его поведения (docs/35-stage4-plan.md, Р144).
   */
  size?: number;
  /**
   * Сопротивление стихиям — доля урона, которую враг гасит: 0.5 — вдвое
   * меньше урона, −0.5 — в полтора раза больше. Не задано — ноль. Стихийное
   * оружие должно быть ощутимо сильнее против уязвимого врага и слабее
   * против стойкого: на этом держится сборка против конкретных врагов.
   * Физическому сопротивления нет — его роль играет здоровье.
   */
  resist?: Partial<Record<StatusElement, number>>;
  /**
   * Стихия атаки врага — касания, взрыва, снаряда, удара кастера
   * (docs/35-stage4-plan.md §3.3). Не задана — физическая. Стихийную атаку
   * гасит сопротивление игрока этой стихии, и она накладывает на игрока
   * состояние: горение, холод, шок или яд.
   */
  element?: StatusElement;
  /** шанс наложить состояние за попадание, от 0 до 1; не задан — каждое попадание */
  statusChance?: number;
  /** след из луж за врагом; не задан — врага без следа */
  trail?: EnemyTrailDef;
}

/**
 * Параметры обязательны только там, где у паттерна нет разумного умолчания:
 * делящемуся врагу не из чего выбрать, на кого распадаться.
 */
type EnemyDefFor<P extends EnemyPattern> = EnemyDefBase & { pattern: P } & (
    {} extends EnemyPatternParams[P]
      ? { params?: EnemyPatternParams[P] }
      : { params: EnemyPatternParams[P] }
  );

export type EnemyDef = { [P in EnemyPattern]: EnemyDefFor<P> }[EnemyPattern];

/**
 * Стейдж врага: та же тварь, но матёрее. Стейджи открываются по ходу забега и
 * применяются ко всем обычным врагам сразу, а не заводятся отдельным типом на
 * каждую ступень: иначе гайдбук и таймлайн распухли бы втрое, а игрок увидел
 * бы «ещё одного врага» вместо «этого же, но злее».
 *
 * Открывшийся стейдж **не вытесняет** прежние: в потоке идут все открытые, по
 * весам. Игрок должен видеть разницу между первой крысой и той, что приходит
 * на шестой минуте, и при этом узнавать обеих.
 */
export interface EnemyStageDef {
  /** с какой секунды забега стейдж начинает приходить в потоке */
  fromSec: number;
  /** доля стейджа в потоке среди открытых — относительная, не проценты */
  weight: number;
  hpMul: number;
  damageMul: number;
  speedMul: number;
  /** множитель опыта: матёрый враг обязан и качать лучше, иначе его незачем убивать */
  xpMul: number;
  /**
   * Имя ступени для игрока — ключ i18n. Первая ступень имени не имеет: это
   * обычный враг, и называть его «обычным» в гайдбуке незачем.
   */
  nameKey?: string;
}

// --- Карта: границы мира и камера, см. docs/26-stage2-plan.md, WP4.2 и WP4.3 ---

/**
 * Границы карты. Каждая ось необязательна: карта бывает ограничена по ширине,
 * по высоте, по обеим осям или бесконечна по обеим (решение Р3). Значение —
 * половина размера карты в игровых единицах в каждую сторону от центра, где
 * игрок начинает забег.
 */
export interface MapBoundsDef {
  halfWidth?: number;
  halfHeight?: number;
}

/**
 * Динамическая камера. Видимая область задаётся **площадью**, а не шириной и
 * высотой: портрет и ландшафт обязаны видеть одинаковый объём мира разной
 * формы (решение Р14), иначе телефон в ландшафте получает преимущество, а
 * широкий монитор — тем более.
 *
 * Камера — только рендер. Симуляция о масштабе не знает; от этих чисел она
 * берёт лишь радиус кольца спавна, и берёт его от **максимальной** видимой
 * области, одинаковой на всех устройствах.
 */
export interface MapCameraDef {
  /** сколько игровых единиц² видно в движении — дальний масштаб */
  viewAreaMoving: number;
  /** сколько видно на остановке — ближний масштаб */
  viewAreaIdle: number;
  /** предельное соотношение сторон видимой области */
  maxAspect: number;
  /** постоянная времени следования за игроком, с */
  followSmoothingSec: number;
  /** постоянная времени перехода масштаба, с */
  zoomSmoothingSec: number;
  /**
   * Задержка перед приближением. Короткая остановка при уклонении не должна
   * дёргать камеру; отдаление, наоборот, мгновенное — игроку нужно видеть,
   * куда он бежит.
   */
  zoomInDelaySec: number;
}

export interface MapDef {
  id: string;
  nameKey: string;
  /** не задано — мир бесконечен по обеим осям */
  bounds?: MapBoundsDef;
  camera: MapCameraDef;
}

// --- Таймлайн спавна, см. docs/26-stage2-plan.md, WP4.4 ---
// Не «волны с паузами», а непрерывный поток: отрезок таймлайна задаёт состав
// врагов, темп спавна и потолок живых. В аналитике отрезок называется волной
// (`wave_reached`), смысл термина уточнён (docs/22-analytics-and-metrics.md §5.3).

/** Непрерывный спавн одного типа врага на отрезке. */
export interface TimelineSpawnDef {
  enemy: string;
  /** врагов в секунду — поток, а не разовая волна */
  perSec?: number;
  /** разовый выброс в начале отрезка */
  burst?: number;
}

/**
 * Событие отрезка: `ring` окружает игрока кольцом, `flank` выбрасывает рой с
 * одной стороны. И то, и другое появляется за пределами видимой области.
 */
export type TimelineEventKind = "ring" | "flank" | "cordon";

/**
 * Кольцо стражей (Р112, tasks/T-0170): числа самого кольца — у события, а не у
 * врага, потому что одному стражу в разных кольцах нужны разные числа. Все
 * расстояния — в игровых единицах, время — в секундах; движок сам умножает их
 * на плотность экрана. Границы допустимого проверяет `findTimelineProblems`.
 */
export interface CordonRingDef {
  /** на каком расстоянии от центра стражи встают в строй сразу, со вспышкой */
  radius: number;
  /** до какого радиуса строй сжимается и дальше не идёт: иначе игрока раздавит стенкой */
  minRadius: number;
  /** на сколько единиц в секунду строй сжимается; не быстрее скорости стража — иначе строй не удержать */
  shrinkPerSec: number;
  /** сколько секунд кольцо живёт, если строй не пробили: потом стражи исчезают */
  lifeSec: number;
  /** кто появляется внутри строя с телеграфом: элита и босс, не стражи */
  inner?: CordonInnerDef[];
}

/** Элита или босс внутри кольца (Р166, tasks/T-0335). */
export interface CordonInnerDef {
  /** id элиты или босса из контента */
  enemy: string;
  /** сколько их, от 1 до 4 */
  count: number;
  /** с какой секунды забега запись действует; не задано — с любой */
  fromSec?: number;
}

export interface TimelineEventDef {
  kind: TimelineEventKind;
  enemy: string;
  count: number;
  /** числа кольца; обязательны у события `cordon` и запрещены у остальных */
  ring?: CordonRingDef;
}

export interface TimelineSegmentDef {
  /** секунда начала отрезка */
  fromSec: number;
  /** потолок живых врагов; не задан — берётся из кривой бесконечного режима */
  maxAlive?: number;
  spawns: TimelineSpawnDef[];
  events?: TimelineEventDef[];
}

/** Событие генерируемой части таймлайна: повторяется раз в N отрезков. */
export interface EndlessEventDef {
  everySegments: number;
  kind: TimelineEventKind;
  enemy: string;
  count: number;
  /** числа кольца; обязательны у события `cordon` */
  ring?: CordonRingDef;
}

/**
 * Кривая бесконечного режима: чем продолжается таймлайн после последнего
 * отрезка, расписанного руками. Параметры, а не сто строк данных — забег не
 * кончается, а расписывать его руками до бесконечности нельзя.
 */
export interface EndlessCurveDef {
  /** с какой секунды отрезки генерируются вместо ручных */
  fromSec: number;
  /** длительность одного генерируемого отрезка */
  segmentSec: number;
  /** бюджет угрозы в секунду на первом генерируемом отрезке */
  threatPerSec: number;
  /** во сколько раз растёт бюджет угрозы за отрезок */
  threatGrowth: number;
  /**
   * Потолок живых врагов. Упёрлись — дальше сложность растёт не числом, а
   * здоровьем и уроном: число врагов на экране ограничено производительностью
   * (docs/25-week1-fps-trials.md §6.5).
   */
  maxAlive: number;
  /** множитель здоровья врагов за отрезок */
  hpGrowth: number;
  /** множитель урона врагов за отрезок */
  damageGrowth: number;
  /** порядок ввода типов врагов, от простых к сложным */
  pool: string[];
  /** сколько типов из пула доступно на первом генерируемом отрезке */
  startTypes: number;
  /** на сколько типов пул расширяется за отрезок */
  typesPerSegment: number;
  /** сколько типов идёт одновременно: комбинации паттернов, а не один тип */
  mixSize: number;
  events: EndlessEventDef[];
}

// --- Оружие, пассивки и прокачка внутри забега ---
// Персонаж атакует постоянно; вид атаки задаёт оружие, силу — его уровень и
// пассивки. Новое поведение — код, новое оружие на готовом поведении и все
// числа — данные (docs/26-stage2-plan.md, WP2).

export type WeaponBehavior =
  | "projectile_nearest"
  | "projectile_facing"
  | "orbit"
  | "aura"
  | "area_strike";

/**
 * Числа оружия на одном уровне. Что именно значит поле, зависит от поведения:
 * у зоны урона `cooldownSec` — период тика, у снаряда — перезарядка.
 * Незаданное поле поведение берёт из своих умолчаний.
 */
export interface WeaponLevel {
  damage: number;
  cooldownSec: number;
  /** снарядов или орбитеров за срабатывание */
  projectiles?: number;
  /** сколько врагов пробивает снаряд, прежде чем исчезнуть */
  pierce?: number;
  /** радиус зоны: аура, удар по площади, орбита */
  areaRadius?: number;
  projectileSpeed?: number;
  /** время жизни снаряда или зоны */
  ttlSec?: number;
  /** шанс наложить состояние своей стихии за попадание, от 0 до 1 */
  statusChance?: number;
}

/** Рецепт эволюции: навык, который должен быть в наборе рядом с базовым оружием на максимуме. */
export interface WeaponRecipe {
  passive: string;
}

export interface WeaponDef {
  id: string;
  behavior: WeaponBehavior;
  nameKey: string;
  descriptionKey: string;
  /** вес в выборе улучшений; по умолчанию 1 */
  weight?: number;
  /** стихия урона; не задана — физический */
  element?: ElementId;
  /**
   * Эволюция базового оружия `evolvedFrom` (tasks/T-0102): запись после всех
   * базовых, один уровень, то же поведение и стихия. Задаётся вместе с `recipe`.
   * Выдаёт её только сундук забега; в карточках уровня её нет.
   */
  evolvedFrom?: string;
  recipe?: WeaponRecipe;
  /** уровни по порядку: levels[0] — первый уровень */
  levels: WeaponLevel[];
}

/**
 * Параметры, которые снаряжение, дерево и бусты меняют на весь забег
 * (docs/35-stage4-plan.md §3.3, WP7). Движок получает их готовым набором и не
 * знает про предметы: снаряжение — понятие экономики, а не боя.
 *
 * Значение — прибавка, и её смысл зависит от параметра:
 * - `damage`, `area`, `projectileSpeed`, `duration`, `moveSpeed`,
 *   `pickupRadius`, урон стихии `damageFire` … `damagePoison` и
 *   `statusChance` — к множителю: `0.12` — это +12%;
 * - `cooldown` — ускорение: `0.05` — перезарядка на 5% короче;
 * - `maxHp`, `regenPerSec`, `armor` — числом: `20` — +20 здоровья;
 * - `resistFire` … `resistPoison` — доля сопротивления: `0.1` — +10%.
 */
export const LOADOUT_STATS = [
  "damage",
  "cooldown",
  "area",
  "projectileSpeed",
  "duration",
  "moveSpeed",
  "pickupRadius",
  "maxHp",
  "regenPerSec",
  "armor",
  "resistFire",
  "resistCold",
  "resistLightning",
  "resistPoison",
  "damageFire",
  "damageCold",
  "damageLightning",
  "damagePoison",
  "statusChance",
] as const;

export type LoadoutStat = (typeof LOADOUT_STATS)[number];

/** Класс устройства игрока: от него зависит потолок живых врагов (подстройка давления, Р67). */
export const DEVICE_CLASSES = ["standard", "light"] as const;

export type DeviceClass = (typeof DEVICE_CLASSES)[number];

/**
 * Набор на забег: модификаторы параметров и активные бусты. Пишется в запись
 * и снимок забега — иначе повтор и продолженный забег разошлись бы с
 * оригиналом. Пустой набор — забег без снаряжения.
 */
export interface RunLoadout {
  modifiers: Partial<Record<LoadoutStat, number>>;
  /** id активных бустов; движок их пока только записывает (WP8) */
  boosts: string[];
  /**
   * Уровень аккаунта из подписанного снимка (docs/35-stage4-plan.md §3.13,
   * WP25): от него — открытое оружие, навыки и слоты под них. Нет поля —
   * открыто всё: так идут запись и снимок прошлой сборки, стенд и тесты
   * баланса. Оболочка на новом забеге ставит его всегда.
   */
  accountLevel?: number;
  /**
   * Класс устройства (docs/35-stage4-plan.md, Р67): на слабом телефоне потолок
   * живых врагов ниже. Класс влияет на бой, значит обязан попасть в запись и
   * снимок забега, а набор туда уже попадает — отдельное поле не нужно. Нет
   * поля — обычное устройство: `"standard"` в набор не пишется.
   */
  deviceClass?: DeviceClass;
}

/**
 * Подписанный снимок надетого (Р17): сервер выдаёт его, клиент берёт с собой
 * в забег — в том числе без сети — и возвращает в итоге. Подпись проверяет
 * только сервер; клиенту снимок — непрозрачный пропуск и числа для движка.
 */
export interface SignedLoadout {
  accountId: string;
  /**
   * Параметры — строками, а не `LoadoutStat`: сервер новее клиента может
   * прислать параметр, которого движок не знает, а подпись считается по всем.
   */
  modifiers: Record<string, number>;
  /**
   * Уровень аккаунта на момент выдачи (WP25): от него движок открывает
   * оружие, навыки и слоты. Необязательное: снимок прошлой сборки его не несёт.
   */
  accountLevel?: number;
  /** UTC, миллисекунды */
  issuedAtMs: number;
  signature: string;
}

/** Характеристики игрока, которые меняют пассивки. */
export type PlayerStat =
  | "damage"
  | "cooldown"
  | "area"
  | "projectileSpeed"
  | "duration"
  | "projectiles"
  | "moveSpeed"
  | "maxHp"
  | "regenPerSec"
  | "pickupRadius"
  | "armor"
  /** сопротивление всем стихиям сразу — доля урона, которую гасит игрок */
  | "resist"
  | "resistFire"
  | "resistCold"
  | "resistLightning"
  | "resistPoison";

/**
 * Пассивное улучшение. `levels` — итоговое значение на каждом уровне, а не
 * прибавка к предыдущему: так в таблице сразу видно, что даёт третий уровень,
 * и нельзя случайно получить произведение прибавок.
 */
/**
 * Категория пассивки. У каждой категории свои слоты: игрок выбирает, чем
 * жертвует, и к десятой минуте не собирает всё сразу.
 */
export type PassiveCategory = "attack" | "defense" | "mobility";

export const PASSIVE_CATEGORIES: readonly PassiveCategory[] = ["attack", "defense", "mobility"];

export interface PassiveDef {
  id: string;
  nameKey: string;
  descriptionKey: string;
  /** в слот какой категории встаёт пассивка */
  category: PassiveCategory;
  stat: PlayerStat;
  /** `mul` — множитель (1.1 это +10%), `add` — слагаемое */
  op: "add" | "mul";
  weight?: number;
  levels: number[];
}

/**
 * Буст — разовое усиление на один забег (docs/35-stage4-plan.md §3.5, Р39).
 * Данные геймдизайнера (`core-game/src/content/boosts.ts`); цену и списание
 * знает сервер, движок — только эффект. Эффекты складываются: буст может
 * и прибавить параметр, и дать щит.
 */
export interface BoostDef {
  id: string;
  nameKey: string;
  descriptionKey: string;
  /** прибавки к параметрам на весь забег — та же шкала, что у снаряжения */
  modifiers?: Partial<Record<LoadoutStat, number>>;
  /** сколько попаданий гасит щит целиком */
  shieldHits?: number;
  /** на сколько уровней забег начинается выше первого — столько выборов сразу */
  startLevels?: number;
  /** сколько лишних карточек на каждом выборе улучшения */
  extraOffers?: number;
  /** заряды действий с карточками на забег — прибавка к зарядам уровня аккаунта */
  cardTools?: Partial<CardTools>;
}

/**
 * Заряды действий на выборе улучшения (docs/39-retention-mechanics.md Б3):
 * переброс меняет карточки, пропуск берёт уровень за опыт, изгнание убирает
 * предмет из забега.
 */
export interface CardTools {
  reroll: number;
  skip: number;
  banish: number;
}

/**
 * Строка таблицы зарядов по уровню аккаунта: значение — итог с этого уровня,
 * как у слотов; не заданное — как строкой ниже.
 */
export type CardToolUnlockDef = { level: number } & Partial<CardTools>;

/** Правила действий с карточками — данные геймдизайнера. */
export interface CardToolRules {
  /** доля опыта до следующего уровня, которую платит пропуск */
  skipXpRatio: number;
}

/**
 * Что остаётся после убитого врага. Данные геймдизайнера
 * (`core-game/src/content/drops.ts`).
 */
/**
 * Второй шанс — продолжение забега после смерти
 * (docs/07-monetization-and-ads.md §8). Числа решает геймдизайнер
 * (docs/34-stage3-plan.md, О1); проверку диапазонов делает тест контента.
 */
export interface ContinueDef {
  /** сколько продолжений за забег; 0 — второго шанса нет */
  perRun: number;
  /** сколько здоровья возвращается: доля максимального, больше 0 и не больше 1 */
  restoreHpRatio: number;
  /**
   * Сколько секунд после возврата игрока нельзя ранить. Врагов на поле к этому
   * моменту нет, но новые подходят с кольца спавна, а снаряды летят с края
   * экрана — без неуязвимости игрок умирал бы, не успев сориентироваться.
   */
  invulnerableSec: number;
}

export interface DropsDef {
  gems: {
    /**
     * На сколько кристаллов максимум делится опыт одного врага. Сумма опыта
     * от этого не меняется — меняется только, сколько кристаллов разлетится.
     * 1 — всегда один кристалл.
     */
    maxPerKill: number;
  };
  medkits: {
    /** шанс аптечки с рядового врага, от 0 до 1 */
    chance: number;
    /** шанс с элиты: элита — контрольная точка, и награда за неё должна чувствоваться */
    eliteChance: number;
    /** сколько лечит: доля максимального здоровья, больше 0 и не больше 1 */
    healRatio: number;
    /** больше этого на поле не лежит — новые не падают, пока игрок не подберёт */
    maxOnField: number;
  };
  /** магнит: подобранный, притягивает к игроку все кристаллы на поле */
  magnets: {
    chance: number;
    eliteChance: number;
    maxOnField: number;
  };
  /**
   * динамит: подобранный, взрывается вокруг игрока — рядовых врагов в радиусе
   * убивает, элите снимает долю здоровья, но не убивает
   */
  dynamite: {
    chance: number;
    eliteChance: number;
    maxOnField: number;
    /** радиус взрыва в игровых единицах */
    radiusUnits: number;
    /** доля базового здоровья элиты, которую снимает взрыв; меньше 1 */
    eliteHpRatio: number;
  };
  /**
   * заморозка: подобранная, останавливает всех живых врагов на срок — они не
   * ходят, не бьют и не ведут таймеры паттернов; горение и яд продолжают тикать
   */
  freeze: {
    chance: number;
    eliteChance: number;
    maxOnField: number;
    /** на сколько секунд враги замирают, больше 0 и не больше 30 */
    durationSec: number;
    /** какую долю срока стоит босс, от 0 до 1: целый срок без передышки делал бы босса бессильным */
    bossDurationRatio: number;
  };
}

/** Сколько улучшений выдаёт сундук забега. */
export type ChestSize = 1 | 3 | 5;

/** Кто роняет сундук: с рядовых врагов он не падает. */
export type ChestSource = "elite" | "boss";

/**
 * Сундук забега (docs/39-retention-mechanics.md Б1): падает с элиты и босса,
 * при касании выдаёт несколько улучшений сам. Числа — стартовые, их крутит
 * геймдизайнер в `content/chests.ts`.
 */
export interface ChestsDef {
  /** размеры первых сундуков по порядку выпадения; дальше — по весам `sizes` */
  opening: readonly ChestSize[];
  /** вес каждого размера в броске после схемы `opening` */
  sizes: readonly { size: ChestSize; weight: number }[];
  /** сундук с босса не меньше этого размера; значение должно быть среди `sizes` */
  bossMinSize: ChestSize;
  /** во сколько раз вес повышения уже взятого предмета больше веса нового; не меньше 1 */
  ownedWeightMul: number;
  /** ниже этой доли здоровья запасная награда — аптечка; от 0 (не включая) до 1 */
  lowHpRatio: number;
  /** запасной опыт — доля пути до следующего уровня; от 0 (не включая) до 1 */
  xpRatio: number;
  /** сундуков на поле одновременно; 0 — сундуков нет */
  maxOnField: number;
  /**
   * Поздние сундуки скромнее: с секунды `afterSec` забега размер бросается по
   * этой таблице, а не по `sizes`. Растянутая прокачка (Р129) держится на том,
   * что набор не доукомплектовывается сундуками за десятой минутой: пятерной
   * сундук с позднего босса одним касанием закрывал бы несколько уровней
   * навыков. Схема `opening` приоритетнее и действует, как раньше.
   */
  late?: ChestsLateDef;
}

/** Таблица размеров поздних сундуков (`ChestsDef.late`). */
export interface ChestsLateDef {
  /** с какой секунды забега сундуки бросаются по `sizes`; больше нуля */
  afterSec: number;
  /** вес каждого размера; в среднем скромнее основной таблицы */
  sizes: readonly { size: ChestSize; weight: number }[];
  /** сундук с босса в это время не меньше этого размера; значение должно быть среди `sizes` */
  bossMinSize: ChestSize;
}

/** Награда сундука: те же улучшения, что на карточках, и опыт как запасной вариант. */
export type ChestReward = Omit<UpgradeOption, "kind"> & { kind: Exclude<UpgradeOptionKind, "limit"> | "xp" };

// --- Тайники рубежа (docs/35-stage4-plan.md, Р153; design/art/meta-v2.md §5) ---
// Места на бесконечной карте, ради которых стоит идти: причина двигаться и
// выбор «рискнуть или нет». Очков рейтинга не дают — дают силу.

/**
 * Вид тайника. Капище — выбор благословения, клад — сундук, камень-указатель
 * открывает остальные тайники на радаре, огонёк летит к ближайшему неоткрытому.
 * Порядок — канонический: в итоге забега и в кодексе виды идут по нему.
 */
export const SECRET_KINDS = ["shrine", "hoard", "stone", "tree", "rift", "wisp"] as const;

export type SecretKind = (typeof SECRET_KINDS)[number];

/**
 * Виды, которые бывают местом на карте. Огонёк к ним не относится: он один на
 * забег, появляется у игрока и места в кольце не занимает.
 */
export type SecretPlaceKind = Exclude<SecretKind, "wisp">;

/** Вес вида при выборе того, что окажется на месте тайника кольца. */
export interface SecretKindWeight {
  kind: SecretPlaceKind;
  /** больше нуля */
  weight: number;
}

/**
 * Кольцо вокруг старта: сколько тайников в нём и какие виды. Радиусы — в
 * игровых единицах от точки старта; кольца идут по возрастанию и не
 * пересекаются.
 */
export interface SecretRingDef {
  minRadius: number;
  maxRadius: number;
  /** сколько мест в кольце — целое, не меньше 1; мест на карте всегда ровно столько, сколько в кольцах */
  count: number;
  /** виды по весам; в первом кольце — только капище, найти его должен каждый */
  kinds: readonly SecretKindWeight[];
}

/**
 * Благословение капища: прибавка на весь забег. Параметры и пределы — те же,
 * что у снаряжения и бустов (`LoadoutStat`, `LOADOUT_BOUNDS`), поэтому вместе
 * с ними оно упирается в страховку движка.
 */
export interface BlessingDef {
  id: string;
  /** ключ названия — `blessing.<id>` */
  nameKey: string;
  modifiers: Partial<Record<LoadoutStat, number>>;
}

/**
 * Тайники рубежа — данные геймдизайнера (`core-game/src/content/secrets.ts`).
 * Расстояния и радиусы — в игровых единицах, скорость — единиц в секунду.
 */
export interface SecretsDef {
  /** кольца от старта; пусто — на карте тайников нет */
  rings: readonly SecretRingDef[];
  /** минимальное расстояние между тайниками на земле, единицы; 0 — без требования */
  minGapUnits: number;
  /** капище: постоять в круге `holdSec` секунд, выбрать одно из `offers` благословений */
  shrine: { radius: number; holdSec: number; offers: number };
  /** клад: постоять в круге `holdSec` секунд, получить сундук размера `chestSize` */
  hoard: { radius: number; holdSec: number; chestSize: ChestSize };
  /** камень-указатель: коснуться — все тайники видны на радаре */
  stone: { radius: number };
  /**
   * древо-оберег: пока игрок в круге, лечит `healPerSec` долей максимума здоровья в секунду и раз в
   * `shieldEverySec` секунд даёт щит на одно попадание; не исчезает, отошёл — прекращается
   */
  tree: { radius: number; healPerSec: number; shieldEverySec: number };
  /**
   * разлом Нави: войти в круг — выходит волна из `elites` элит кольцом `ringRadius` вокруг разлома,
   * мимо потолка живых; типы элит — те, что таймлайн к этой секунде уже выпускал. Убиты все — сундук
   * размера `chestSize`; за `timeLimitSec` секунд не добил — разлом закрыт без награды
   */
  rift: { radius: number; elites: number; ringRadius: number; chestSize: ChestSize; timeLimitSec: number };
  /**
   * огонёк — один на забег, если на карте есть места: на секунде `appearSec` появляется у игрока и
   * ведёт к ближайшему неоткрытому шагами (Р214): перелёт длиной `hopUnits` в сторону цели со
   * скоростью `speed` и боковым отклонением `swayMin…swayMax` долей шага, каждый следующий шаг — в
   * другую сторону; после посадки ждёт, пока игрок не подойдёт ближе `waitUnits`; последний шаг
   * идёт прямо к краю круга цели. Нет неоткрытых мест — гаснет
   */
  wisp: { appearSec: number; speed: number; hopUnits: number; swayMin: number; swayMax: number; waitUnits: number };
  /** набор благословений капища */
  blessings: readonly BlessingDef[];
}

/**
 * Осада стоящего — данные геймдизайнера (`core-game/src/content/siege.ts`, Р197, tasks/T-0392).
 * Кто после `fromSec` долго стоит в одном круге, того рубеж берёт в осаду: строй стражей и кольцо элит.
 * Расстояния и радиусы — в игровых единицах, время — в секундах.
 */
export interface SiegeDef {
  /** с какой секунды забега директор следит за стоянием; раньше стоять можно */
  fromSec: number;
  /** круг стояния вокруг якоря: пока игрок в нём, копится счётчик; вышел — якорь переезжает */
  radius: number;
  /** сколько секунд стоять до осады */
  holdSec: number;
  /** за сколько секунд до осады на земле загорается кольцо предупреждения; меньше `holdSec` */
  warnSec: number;
  /** пауза после осады, секунды: новой осады в ней нет */
  cooldownSec: number;
  /** сколько секунд подряд вне осады снимают один уровень */
  calmSec: number;
  /** во сколько раз число стражей и элит растёт за уровень, от 1 до 2 */
  growth: number;
  /** уровень осады растёт с каждой осадой забега до этого потолка, от 1 до 10 */
  maxLevel: number;
  /** строй: страж, сколько их на нулевом уровне и числа кольца (как у события `cordon`) */
  cordon: { enemy: string; count: number; ring: CordonRingDef };
  /** сколько элит выходит кольцом на нулевом уровне; типы — те, что таймлайн к этой секунде уже выпускал */
  eliteCount: number;
}

/**
 * Тело неубиваемого преследователя (docs/35-stage4-plan.md, Р205, tasks/T-0421): удары оружия его
 * не убивают, а отталкивают, а касание снимает долю здоровья и отбрасывает игрока. Расстояния — в
 * игровых единицах, время — в секундах.
 */
export interface StalkerBodyDef {
  /** доля максимума здоровья игрока за одно касание, мимо брони и сопротивлений */
  touchMaxHpShare: number;
  /** отброс игрока после касания: на сколько единиц и за сколько секунд */
  knockback: { distance: number; sec: number };
  /** сколько после касания он не бьёт снова */
  touchCooldownSec: number;
  /** сколько после касания он стоит на месте */
  recoverSec: number;
  push: {
    /** первый толчок серии, единиц */
    first: number;
    /** каждый следующий толчок серии — предыдущий, умноженный на это */
    decay: number;
    /** столько секунд без попаданий — серия сначала */
    seriesResetSec: number;
    /** за любые 60 тиков подряд — не дальше этого, единиц */
    maxPerSec: number;
  };
}

/** Отрезок значений `[min, max]`, из которого поток случайности бросает число. */
export interface StalkerRange {
  min: number;
  max: number;
}

/**
 * Когда и как появляется преследователь (Р205, tasks/T-0423). Время — в секундах, расстояния — в
 * игровых единицах.
 */
export interface StalkerAppearDef {
  /** с какой секунды забега он приходит */
  fromSec: number;
  /** первое предвестие — через столько секунд после `fromSec` */
  firstDelaySec: StalkerRange;
  /** пауза от конца появления до следующего предвестия на `fromSec` */
  gapSec: StalkerRange;
  /** она же на `lateAtSec` и дальше; между ними — линейно */
  lateGapSec: StalkerRange;
  lateAtSec: number;
  /** сколько секунд длится погоня */
  chaseSec: StalkerRange;
  /** сколько горит предвестие до выхода */
  omenSec: number;
  /** сколько он стоит, растворяясь, после погони */
  fadeSec: number;
  /** на каком расстоянии от игрока выходит: на виду и у самого узкого экрана */
  appearDistance: number;
  /** дальше этого от игрока он растворяется и возникает ближе */
  farDistance: number;
  /** ниже этого уровня аккаунта он не приходит; забег без уровня идёт с ним */
  minAccountLevel: number;
}

/** Правила преследователя целиком: какой враг им служит, как устроено его тело и когда он приходит. */
export interface StalkerDef {
  /** id врага паттерна `stalker` */
  enemy: string;
  body: StalkerBodyDef;
  appear: StalkerAppearDef;
}

/** Какие виды тайников забег нашёл и использовал: без повторов, в каноническом порядке. */
export interface RunSecretsSummary {
  found: SecretKind[];
  used: SecretKind[];
}

/**
 * Отметка рубежа — секунда забега, на которой приходит страж (Р102, Р105,
 * docs/39-retention-mechanics.md Б6). Одна константа на движок и сервер: движок
 * ставит стража, сервер проверяет заявленную победу (`clearedSec` не раньше
 * отметки); второй копии нет. Число стартовое, калибрует геймдизайнер.
 */
export const RUBEZH_AT_SEC = 600;

/**
 * Минимальная длительность боя со стражем, секунды (T-0121): стража нельзя убить
 * быстрее. Сервер не принимает победу раньше `RUBEZH_AT_SEC + RUBEZH_MIN_FIGHT_SEC`.
 * Число стартовое, калибрует геймдизайнер.
 */
export const RUBEZH_MIN_FIGHT_SEC = 5;

/**
 * Во сколько раз победа над стражем умножает награду забега — монеты и опыт
 * аккаунта, один раз за забег, поверх множителя сложности и до потолков забега
 * (T-0121, Р102, docs/32-balance.md). Платит сервер, оболочка читает готовое
 * `rubezhMul` из ответа награды. Число стартовое, калибрует геймдизайнер.
 */
export const RUBEZH_REWARD_MUL = 2;

/** Правила рубежа: когда приходит страж и кто он (`content/rubezh.ts`). */
export interface RubezhDef {
  /** секунда забега, на которой приходит страж */
  atSec: number;
  /** id врага из контента: босс без снарядов */
  guard: string;
}

/**
 * Рубеж в итоге забега (T-0120). Победа — убитый страж, а не конец забега: она
 * записывается в итог и не сбрасывается смертью или сдачей.
 */
export interface RunRubezh {
  /** страж пришёл: забег дожил до отметки */
  reached: boolean;
  /** секунда забега, на которой страж пал; `null` — не пал */
  clearedSec: number | null;
  /** остаток здоровья живого стража целым процентом 1–100 к концу забега; `null` — стража нет или он убит */
  guardHpPercent: number | null;
}

/**
 * Режим забега (T-0278, Р151). `endless` — обычный бесконечный; `prologue` —
 * пролог, первый забег аккаунта на три минуты: свой таймлайн, оберег, большой
 * первый сундук, «Советуем» и победа над Стражем рубежа. Сложность пролога
 * движок ставит сам — «лёгкая».
 */
export type RunMode = "endless" | "prologue";

export const RUN_MODES: readonly RunMode[] = ["endless", "prologue"];

/**
 * Пролог первого забега — данные геймдизайнера (`core-game/src/content/prologue.ts`,
 * docs/35-stage4-plan.md Р151). Таймлайн того же вида, что у бесконечного режима;
 * кривая бесконечного режима в прологе не работает: после последнего отрезка поток
 * держится как есть.
 */
export interface PrologueDef {
  /** отрезки пролога; последним событием идёт Страж рубежа */
  timeline: TimelineSegmentDef[];
  /** множитель здоровья Стража в прологе: бой должен занимать 25–50 секунд при набранной за три минуты силе */
  guardHpMul: number;
  /** оберег: здоровье не падает ниже этой доли максимума, смерть в прологе невозможна */
  hpFloorRatio: number;
  /** размер первого выпавшего сундука вместо `ChestsDef.opening[0]` */
  firstChestSize: ChestSize;
  /** своя кривая опыта: первый уровень почти сразу */
  levelCurve: LevelCurveDef;
  /** во сколько раз дальше берутся кристаллы и подборы */
  pickupRadiusMul: number;
  /** что советуем на первом выборе улучшения */
  recommendFirstOffer: "new_weapon";
}

/** Пролог в итоге забега: победа над Стражем и секунда, на которой забег кончился. */
export interface RunPrologue {
  /** Страж пал */
  won: boolean;
  /** секунда победы, а у забега без победы — секунда выхода */
  sec: number;
}

/**
 * Уровень сложности забега. Выбирается перед забегом; рекорд и лидерборд
 * ведутся по каждому отдельно — время на «Сложной» и на «Лёгкой» несравнимо.
 */
export type DifficultyId = "easy" | "normal" | "hard";

export const DIFFICULTY_IDS: readonly DifficultyId[] = ["easy", "normal", "hard"];

/**
 * Во сколько раз сложность меняет врагов и темп. Единицы — таймлайн как в
 * контенте; множители ложатся поверх кривой сложности, а не вместо неё.
 */
export interface DifficultyDef {
  id: DifficultyId;
  nameKey: string;
  descriptionKey: string;
  /** здоровье врагов */
  enemyHpMul: number;
  /** урон врагов: касание, взрыв, снаряд */
  enemyDamageMul: number;
  /** темп спавна — врагов в секунду */
  spawnRateMul: number;
  /** потолок живых врагов одновременно */
  maxAliveMul: number;
  /**
   * Опыт в бою: сумма кристаллов за врага равна `round(xp · xpMul)`. Есть только у
   * сложности, составленной с модификатором забега (`composeDifficulty`); в контенте
   * поля нет, и нет поля — множитель 1.
   */
  xpMul?: number;
}

/**
 * Модификатор забега (docs/39-retention-mechanics.md Б8, Р105): условие, которое игрок
 * берёт на себя перед забегом ради награды. Оси ложатся умножением поверх выбранной
 * сложности, плюс опыт в бою. Награда за забег — отдельная таблица
 * `RUN_MODIFIER_REWARD_MUL`, движок её не читает.
 */
export type RunModifierId = "hurry" | "inverse";

export const RUN_MODIFIER_IDS: readonly RunModifierId[] = ["hurry", "inverse"];

export interface RunModifierDef {
  id: RunModifierId;
  nameKey: string;
  descriptionKey: string;
  /** здоровье врагов, множитель поверх сложности */
  enemyHpMul: number;
  /** урон врагов */
  enemyDamageMul: number;
  /** темп спавна — врагов в секунду */
  spawnRateMul: number;
  /** потолок живых врагов одновременно */
  maxAliveMul: number;
  /** опыт в бою: множитель суммы кристаллов за убитого врага */
  xpMul: number;
}

/**
 * Во сколько раз модификатор увеличивает награду за забег (монеты и опыт аккаунта).
 * Лежит здесь, а не в контенте движка, потому что её читают двое: сервер, когда
 * считает награду (T-0122), и лист «Перед забегом», когда подписывает выбор (T-0123).
 * Движок её не читает — награда не влияет на сам бой. Числа стартовые, калибрует
 * геймдизайнер.
 */
export const RUN_MODIFIER_REWARD_MUL: Readonly<Record<RunModifierId, number>> = {
  hurry: 1.25,
  inverse: 1.25,
};

/** Наклоны рычагов подстройки: на сколько множитель меняется на единицу уровня давления. */
export interface PressureLeversDef {
  /** здоровье врагов */
  hp: number;
  /** урон врагов */
  damage: number;
  /** темп спавна */
  spawn: number;
  /** потолок живых */
  alive: number;
  /** на сколько отрезков раньше приходят события элит и боссов кривой на единицу уровня */
  leadPerLevel: number;
}

/**
 * Подстройка давления под силу игрока и устройство (docs/35-stage4-plan.md,
 * Р131, Р65, Р67, Р183) — данные геймдизайнера
 * (`core-game/src/content/pressure.ts`). Подробности — `docs/32-balance.md` §2.7.
 */
export interface PressureDef {
  power: {
    /** очков за один слот: оружия и навыков всех категорий */
    slotPoints: number;
    /** очков за единицу прибавки параметра снаряжения; параметр без записи не считается */
    gear: Partial<Record<LoadoutStat, number>>;
    /** очков за долю набора, которой игроку не хватает до расписания */
    buildPoints: number;
    /** потолок помощи отстающему, очки; сама помощь только вычитает */
    buildCap: number;
    /** ожидаемая доля набора по секундам: пары «секунда, доля» */
    buildSchedule: [number, number][];
  };
  /** сила, при которой давление не поправляется: ровно кривая единой сложности */
  reference: number;
  /** очков выше опорной, на которые уровень давления вырастает на единицу */
  spanUp: number;
  /** очков ниже опорной, на которые уровень давления падает на единицу */
  spanDown: number;
  minLevel: number;
  maxLevel: number;
  levers: {
    /** слабее опорного: работают все рычаги */
    down: PressureLeversDef & { stageShiftSec: number };
    /** сильнее опорного: толпа и события, здоровье и урон едва-едва, ступени не сдвигаются */
    up: PressureLeversDef;
  };
  /** пределы сдвига событий по рангу врага, в отрезках */
  leads: { elite: { min: number; max: number }; boss: { min: number; max: number } };
  devices: {
    /** потолок живых врагов по классу устройства */
    caps: Record<DeviceClass, number>;
    /** с какой секунды забега урезанное потолком добирают здоровье и урон */
    compensateFromSec: number;
    hpComp: number;
    damageComp: number;
    /** во сколько раз добор не больше */
    maxShortfall: number;
  };
}

/** Сколько оружий и пассивок каждой категории игрок держит одновременно. */
export interface LoadoutLimits {
  weapons: number;
  passives: Record<PassiveCategory, number>;
}

/**
 * Что открывает уровень аккаунта (docs/35-stage4-plan.md Р41, §3.13): строка
 * таблицы `content/unlocks.ts`. Открытое остаётся открытым на всех уровнях
 * выше; слоты задаются числом на уровне, с которого действуют. Первая строка —
 * стартовый набор и слоты всех категорий.
 */
export interface AccountUnlockDef {
  level: number;
  /** оружие, которое открывается на этом уровне */
  weapons?: string[];
  /** навыки — пассивки забега, — которые открываются на этом уровне */
  passives?: string[];
  /** слоты с этого уровня; не заданное — как на уровне ниже */
  slots?: { weapons?: number; passives?: Partial<Record<PassiveCategory, number>> };
  /** модификаторы забега, которые открываются на этом уровне (`RUN_MODIFIER_IDS`) */
  modifiers?: string[];
}

/**
 * Кривая опыта: сколько нужно на уровень N. Задаётся формулой, а не таблицей
 * на сто строк, — геймдизайнеру нужно крутить темп, а не каждое число.
 */
export interface LevelCurveDef {
  /** опыт на второй уровень */
  baseXp: number;
  /** во сколько раз дороже следующий уровень */
  growth: number;
  /**
   * Другой рост поздних уровней: с уровня `fromLevel` каждый следующий
   * дороже предыдущего в `late.growth` раз, а не в `growth`. Набор в забеге
   * растянут до 15-й минуты (Р127): при двух навыках по шесть уровней и
   * четырёх оружиях по восемь нужно около семидесяти выборов, а геометрия
   * 1,22 за уровень к 15-й минуте столько уровней не даёт — хвост приходится
   * подбирать отдельно, и он может быть положе основного участка. Не задан —
   * весь рост идёт по `growth`.
   */
  late?: { fromLevel: number; growth: number };
}

export type UpgradeOptionKind =
  | "weapon_new"
  | "weapon_level"
  | "passive_new"
  | "passive_level"
  | "weapon_evolve"
  | "heal"
  /** малая прибавка «Предела»: предлагается, только когда прокачивать нечего */
  | "limit";

/**
 * Запись «Предела» (docs/35-stage4-plan.md, Р130): малая прибавка к параметру,
 * которую можно брать без счёта, когда в наборе всё взято и прокачано. Данные
 * геймдизайнера (`core-game/src/content/upgrades.ts`, `LIMITS`); складывается
 * со снаряжением и бустами и упирается в те же пределы движка.
 */
export interface LimitDef {
  /** id записи; карточка получает id `limit:<id>` */
  id: string;
  nameKey: string;
  descriptionKey: string;
  /** параметр, к которому идёт прибавка, — тот же, что у снаряжения */
  stat: LoadoutStat;
  /**
   * Прибавка за одно нажатие в шкале `LoadoutStat`: у перезарядки это
   * ускорение (0,02 — на 2% короче), у здоровья — число. Больше нуля и не
   * больше 5% предела параметра.
   */
  step: number;
  /** вес при выборе карточек; не задан — 1 */
  weight?: number;
}

/**
 * Вариант выбора при наборе уровня. `id` устойчив между прогонами — именно он
 * пишется в лог ввода, чтобы забег воспроизводился (docs/28-diagnostics.md §3.4).
 */
export interface UpgradeOption {
  id: string;
  kind: UpgradeOptionKind;
  /** id оружия или пассивки; для лечения — пустая строка */
  refId: string;
  /** уровень, который игрок получит, выбрав вариант */
  level: number;
  nameKey: string;
  descriptionKey: string;
  /**
   * «Советуем»: карточка, на которую пролог указывает пальцем (T-0278). Есть
   * только у предложения первого выбора пролога; выбор не навязан.
   */
  recommended?: boolean;
  /**
   * Что именно даёт вариант — по строке на характеристику. Без этого «Искра,
   * уровень 3» ничего не говорит: больше снарядов, быстрее или сильнее? Для
   * нового оружия — его главные числа, для уровня — только то, что меняется.
   */
  changes: UpgradeChange[];
}

/** Как показывать число изменения. */
export type UpgradeChangeFormat =
  /** как есть: урон 6 → 7, снарядов 1 → 2 */
  | "value"
  /** множитель как процент: 1.1 → «+10%», 0.92 → «−8%» */
  | "percent"
  /** прибавка со знаком: «+20» */
  | "plus";

export interface UpgradeChange {
  /** ключ i18n подписи характеристики */
  labelKey: string;
  /** было; `null` — у нового оружия или пассивки, сравнивать не с чем */
  from: number | null;
  to: number;
  format: UpgradeChangeFormat;
  /** меньше — лучше (перезарядка): интерфейс красит улучшение, а не рост числа */
  lowerIsBetter: boolean;
}

// --- Итог забега, см. docs/26-stage2-plan.md, WP3 ---
// Движок считает и отдаёт, оболочка показывает на экране смерти и отправляет
// событием `run_finished` / `run_abandoned`. Сам движок в сеть не ходит и об
// аналитике не знает (docs/27-design-system-and-app-shell.md §3.1).
//
// Считает это всё клиент, поэтому для сервера `RunResult` — заявление игрока,
// а не факт (docs/15-engineering-standards.md §7.1). Приёмник телеметрии
// (WP8) обязан относиться к нему так же: для аналитики закрытого теста этого
// достаточно, для лидерборда этапа 4 — нет, там нужна перепроверка забега по
// seed'у и логу ввода (docs/17-testing-strategy.md §3.5).

/** Чем закончился забег: смертью или сдачей на экране паузы. */
export type RunOutcome = "died" | "abandoned";

export interface RunWeaponSummary {
  id: string;
  level: number;
  /** нанесённый урон — главный вход геймдизайнера для баланса оружий */
  damage: number;
}

export interface RunPassiveSummary {
  id: string;
  level: number;
}

/** Сила игрока и уровень давления на старте забега (подстройка, Р131); числа округлены до сотых. */
export interface RunPressureStart {
  power: number;
  level: number;
  deviceClass: DeviceClass;
}

/** То же на конец забега: сравнение со стартом показывает, насколько набор отстал от расписания. */
export interface RunPressureResult extends RunPressureStart {
  powerEnd: number;
  levelEnd: number;
}

/** Убитая элита или босс: сколько жила и сколько стоила (tasks/T-0292, Р152). */
export interface RunHuntEntry {
  rank: "elite" | "boss";
  /** опыт врага из контента */
  value: number;
  /** секунд от появления до смерти */
  aliveSec: number;
}

export interface RunResult {
  runId: string;
  /** seed забега: с ним и логом ввода забег воспроизводится целиком */
  seed: number;
  outcome: RunOutcome;
  startingWeaponId: string;
  /** карта забега: на старте она одна, но разрез в аналитике нужен сразу */
  mapId: string;
  /** уровень сложности: рекорд и лидерборд — отдельно по каждому */
  difficultyId: DifficultyId;
  /** модификатор забега (T-0119); у забега без него поля нет */
  modifierIds?: RunModifierId[];
  /**
   * Отпечаток игрового контента. Без него правку баланса не отделить от
   * сезонности: два забега с разной длиной могут отличаться и игроком, и
   * версией чисел (docs/22-analytics-and-metrics.md §5.3).
   */
  contentHash: string;
  /**
   * Отрезок таймлайна спавна, до которого дожил игрок. В аналитике это
   * «волна» (`wave_reached`) — распределение по ней показывает, где кривая
   * сложности режет.
   */
  waveReached: number;
  /** главный показатель забега (Р2) и будущая метрика лидерборда */
  survivalSec: number;
  level: number;
  xpCollected: number;
  enemiesKilled: number;
  /** убитые игроком боссы и элиты: потомки делящегося босса рядовые и не в счёте */
  bossKills: number;
  eliteKills: number;
  /** открытые сундуки забега */
  chestsOpened: number;
  /** из них редких: открытых сундуков наибольшего размера из таблицы весов (tasks/T-0175) */
  rareChestsOpened: number;
  /** подобранные кристаллы опыта: слитый с соседним — один, улетевший и запасной опыт сундука — нет */
  crystalsCollected: number;
  /**
   * Найденные и использованные тайники рубежа. Необязательное: оболочка и
   * записи прошлой сборки поля не знают, а движок отдаёт его всегда.
   */
  secrets?: RunSecretsSummary;
  /**
   * Сколько раз рубеж брал игрока в осаду за стояние (tasks/T-0392). Необязательное: итог прошлой
   * сборки поля не знает, а движок отдаёт его всегда. Рейтинг и очки эффективности осада не меняет.
   */
  sieges?: number;
  /**
   * Рубеж: пришёл ли страж, пал ли он и сколько здоровья у него осталось —
   * «почти победил» для экрана смерти (T-0120). Необязательное: итог прошлой
   * сборки поля не знает, а движок отдаёт его всегда.
   */
  rubezh?: RunRubezh;
  /** режим забега; нет поля — `endless`, а у итога прошлой сборки режима и не было */
  mode?: RunMode;
  /** пролог: победа и секунда; есть только у забега в режиме `prologue` (T-0278) */
  prologue?: RunPrologue;
  /** убийства по id врага; враги без убийств не попадают */
  killsByEnemy: Record<string, number>;
  /**
   * Типы врагов, вышедшие в мир, — id в порядке первого появления, без повторов (tasks/T-0479).
   * Не «убил», а «встретил»: босс и элита здесь есть, даже если их не убили. Необязательное:
   * итог прошлой сборки поля не знает.
   */
  enemiesSeen?: string[];
  damageDealt: number;
  damageTaken: number;
  /**
   * Урон по стихиям (docs/35-stage4-plan.md, WP6, «Аналитика»): физическим и
   * каждой стихией, считая горение, яд и перескок молнии. Стихии без урона
   * не попадают — как враги без убийств в `killsByEnemy`.
   */
  damageByElement: Partial<Record<ElementId, number>>;
  /**
   * Самая долгая серия без попадания, целые секунды вниз (Р161, tasks/T-0321):
   * лучшая из закрытых попаданием и текущей на конец забега. Попадание — любой
   * урон, дошедший до игрока сквозь неуязвимость, и удар в щит буста тоже.
   */
  noHitSec: number;
  /**
   * Самая долгая серия без убийства, целые секунды вниз: только закрытые
   * убийством — хвост до смерти или сдачи не считается.
   */
  noKillSec: number;
  /** убийства по стихии добивающего удара; физических в словаре нет, стихии без убийств не попадают */
  killsByElement: Partial<Record<ElementId, number>>;
  weapons: RunWeaponSummary[];
  passives: RunPassiveSummary[];
  /** id врага, нанёсшего смертельный урон; null — забег кончился не смертью */
  deathCause: string | null;
  /** пройденное расстояние в игровых единицах — показатель стиля игры */
  distance: number;
  /** пик числа врагов одновременно в мире */
  peakEnemies: number;
  /**
   * В забеге включали читы режима разработчика. Такой забег не идёт в рекорд
   * устройства и в рейтинг, пока администратор явно не попросит
   * (docs/26-stage2-plan.md, WP14).
   */
  cheats: boolean;
  /**
   * Секунды забега, на которых игрок продолжил после смерти (второй шанс,
   * docs/07-monetization-and-ads.md §8); пусто — не продолжал. Сервер сверяет
   * их с покупками: продолжение без оплаты — подозрительный забег.
   */
  continues: number[];
  /**
   * Бусты, которые движок применил (docs/35-stage4-plan.md §3.5). Сервер
   * сверяет их с покупками на забег. Нет поля — забег без бустов, в том числе
   * итог прошлой сборки.
   */
  boosts?: string[];
  /**
   * Сколько раз за забег переброс карточек взят за рекламу (tasks/T-0199, Р133): не больше одного.
   * Сервер сверяет число с книгой показов. Нет поля — не брали, в том числе итог прошлой сборки.
   */
  adRerolls?: number;
  /** Сила игрока и давление. Нет поля — подстройки не было: забег без уровня аккаунта или итог прошлой сборки. */
  pressure?: RunPressureResult;
  /**
   * Журнал охоты: запись на каждую убитую элиту и босса, до 64 (tasks/T-0292).
   * Необязательный: итог прошлой сборки поля не знает.
   */
  huntLog?: RunHuntEntry[];
  /** Оценка сборки: эволюции × 2 + оружие и навыки на максимуме (tasks/T-0292). */
  buildScore?: number;
}

// --- Забеги под аккаунтом: старт, итог, рейтинг (docs/34-stage3-plan.md, WP4) ---
//
// Контракт клиента с модулем забегов бэкенда. Сервер проверяет тело своей
// схемой; здесь — форма, на которую опирается оболочка. Идентификаторы других
// аккаунтов наружу не отдаются: строка лидерборда знает только, «моя» ли она.

/**
 * Старт забега. Уходит в очередь в начале забега — не на горячем пути: по нему
 * сервер ставит своё время начала и сверяет с ним длительность итога.
 */
export interface RunStartSubmission {
  runId: string;
  difficultyId: DifficultyId;
  startingWeaponId: string;
  contentHash: string;
  /** сколько секунд прошло от начала забега до отправки: старт мог ждать сеть */
  elapsedSec: number;
  /** режим забега; нет поля — `endless` (T-0280, сервер T-0279) */
  mode?: RunMode;
  /** модификатор забега (T-0123, сервер T-0122); нет поля — забег без него */
  modifierIds?: RunModifierId[];
}

export interface RunFinishSubmission {
  /** повтор с тем же `runId` не удваивает статистику */
  runId: string;
  difficultyId: DifficultyId;
  outcome: RunOutcome;
  survivalSec: number;
  level: number;
  enemiesKilled: number;
  startingWeaponId: string;
  /** урон оружия — для листа забега в профиле; забег из очереди прошлой сборки его не знает */
  weapons: { id: string; level: number; damage?: number }[];
  contentHash: string;
  /** модификатор забега (T-0123, сервер T-0122); нет поля — забег без него */
  modifierIds?: RunModifierId[];
  /**
   * id врага, нанёсшего смертельный урон; `null` — сдача. Для сводки «кто чаще
   * убивает». Необязательно: забег в очереди от прошлой сборки поля не знает.
   */
  deathCause?: string | null;
  /** забег в режиме разработчика с читами — в рейтинг и статистику не идёт */
  cheats?: boolean;
  /** администратор просит учесть забег с читами в рейтинге — для проверки рейтинга */
  countInRating?: boolean;
  /**
   * Секунда каждого второго шанса: сервер сверяет их с покупками
   * (docs/34-stage3-plan.md, WP5). Необязательно: забег в очереди от прошлой
   * сборки поля не знает.
   */
  continues?: number[];
  /**
   * Снимок надетого, с которым забег начался (docs/35-stage4-plan.md §3.4,
   * WP7). Нет поля — забег без снаряжения.
   */
  loadout?: SignedLoadout;
  /** бусты, применённые движком; нет поля — забег без бустов */
  boosts?: string[];
  /** переброс карточек за рекламу, 0..1; нет поля — не брали (tasks/T-0199) */
  adRerolls?: number;
  /**
   * Подробности для листа забега в профиле (docs/35-stage4-plan.md, WP4): на
   * вердикт не влияют. Нет полей — забег из очереди прошлой сборки.
   */
  passives?: { id: string; level: number }[];
  stats?: RunFinishStats;
  /** режим забега; нет поля — `endless` (T-0280, сервер T-0279) */
  mode?: RunMode;
  /** пролог: победа и секунда; есть только у забега в режиме `prologue`. Победа приходит как `abandoned` с этим итогом */
  prologue?: RunPrologue;
}

export interface RunFinishStats {
  damageTaken: number;
  xpCollected: number;
  waveReached: number;
  /** кого больше всего убил — пятёрка по убыванию */
  topKills: { enemy: string; count: number }[];
  /**
   * Счётчики для заданий и достижений (tasks/T-0125). Необязательные: сборки
   * и записи очереди до них полей не знают.
   */
  bossKills?: number;
  eliteKills?: number;
  chestsOpened?: number;
  /** редкие сундуки: не больше `chestsOpened` (tasks/T-0175) */
  rareChests?: number;
  crystals?: number;
  /** серии и убийства по стихиям (tasks/T-0321): необязательные по той же причине */
  noHitSec?: number;
  noKillSec?: number;
  killsByElement?: Partial<Record<ElementId, number>>;
  /** типы врагов, вышедшие в мир (tasks/T-0479): по ним сервер открывает записи кодекса; записи прошлых сборок поля не знают */
  enemiesSeen?: string[];
  /** найденные виды тайников (tasks/T-0261): по ним сервер открывает кодекс тайников; записи прошлых сборок поля не знают */
  secretsFound?: string[];
  /** журнал охоты и оценка сборки для очков эффективности (tasks/T-0292): записи прошлых сборок их не знают */
  huntLog?: RunHuntEntry[];
  buildScore?: number;
  /**
   * Сила игрока на старте забега, очки (`RunPressureResult.power`): по ней сервер берёт полосу
   * ожидаемого для очков эффективности (tasks/T-0293). Нет поля — подстройки не было, полоса средняя.
   */
  power?: number;
}

export type DeviceOs = "android" | "ios" | "windows" | "macos" | "linux" | "other";
export type DeviceFormFactor = "phone" | "tablet" | "desktop";

/**
 * Устройство в отчёте диагностики: технические сведения без идентификаторов
 * (docs/28-diagnostics.md §5.2).
 */
export interface DeviceDescription {
  clientPlatform: string | null;
  clientVersion: string | null;
  os: DeviceOs;
  formFactor: DeviceFormFactor;
  screenWidth: number;
  screenHeight: number;
  pixelRatio: number;
  cores: number | null;
  memoryGb: number | null;
}

/**
 * Что решил антифрод: `ok` — прошёл проверки, `suspicious` — сохранён, но не в
 * рейтинге до разбора, `rejected` — невозможный забег.
 */
export type RunVerdict = "ok" | "suspicious" | "rejected";

export interface RunFinishResult {
  /** лучшее время игрока на этой сложности после забега */
  bestSurvivalSec: number;
  isNewBest: boolean;
  /** место в лидерборде сложности, с единицы */
  rank: number | null;
  /** `false` — забег не в рейтинге: читы или вердикт не `ok` */
  recorded: boolean;
  verdict: RunVerdict;
  /**
   * Очки эффективности забега (tasks/T-0293, Р152). Нет поля — очков нет: пролог и обучение,
   * сбой подсчёта, ответ сервера до очков.
   */
  score?: RunScoreView;
}

/** Ось очков: Стойкость, Натиск, Охота, Чистота, Сборка. */
export type RunScoreAxis = "t" | "k" | "h" | "c" | "b";

/** Стиль забега — сильнейшая ось: Стена, Ураган, Охотник, Тень, Мастер. */
export type RunScoreStyle = RunScoreAxis;

/** Очки эффективности в ответе записи забега: индексы осей — 1 значит ровно ожидаемое. */
export interface RunScoreView {
  points: number;
  axes: Record<RunScoreAxis, number>;
  style: RunScoreStyle;
  /** полоса силы, по которой взято ожидаемое */
  band: string;
  /** очки забега той же длины, сыгранного ровно по ожидаемому: черта «ожидаемое» */
  expectedPoints: number;
}

/** Знак у имени в строке списка (T-0235, Р149): выбранный игроком или знак по умолчанию. */
export interface PublicEmblem {
  id: string;
  title: string;
  /** редкость: шкала предметов и отдельный тон `team` у знака «Команда» */
  tier: string;
  category: "status" | "season" | "merit";
  /** порядковый номер сезона — только у сезонного знака */
  season?: number | undefined;
}

/** То, что список показывает рядом с именем игрока: знак, облик героя и выбор аватара. */
export interface PublicMark {
  /** публичный id игрока (T-0247, Р47): 12 строчных hex-знаков; по нему открывается карточка. Нет поля — сервер до публичных id или источник недоступен */
  publicId?: string | undefined;
  emblem?: PublicEmblem | undefined;
  /** действующий облик (T-0237, Р150): выбранный, а если игрок им больше не владеет, — `keeper`; нет поля — сервер до обликов или источник недоступен */
  appearance?: string | undefined;
  /** в кружке аватара фото площадки, а не голова облика (T-0237, Р47); нет поля — голова облика */
  avatarPhoto?: true | undefined;
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  photoUrl: string | null;
  survivalSec: number;
  level: number;
  startingWeaponId: string;
  enemiesKilled: number;
  isMe: boolean;
  /** играл на открытом тесте до вайпа; нет поля — не тестер (Р87) */
  tester?: true | undefined;
  /** поддержал проект (Р109); нет поля — не поддержал */
  supporter?: true | undefined;
  /** публичный id игрока (T-0247): по нему открывается карточка и зовут в друзья; нет поля — сервер до публичных id или источник недоступен */
  publicId?: string | undefined;
  /** знак у имени (T-0240); нет поля — сервер до знаков или источник знаков недоступен, клиент рисует по `tester` и `supporter` */
  emblem?: PublicEmblem | undefined;
  /** действующий облик героя (T-0237); нет поля — сервер до обликов или источник недоступен, клиент рисует Хранителя */
  appearance?: string | undefined;
  /** в кружке аватара фото площадки, а не голова облика (T-0237) */
  avatarPhoto?: true | undefined;
  /** очки престижа за достижения (T-0107); нет поля или ноль — значок не рисуется */
  prestige?: number | undefined;
  /** у аккаунта засчитана победа над стражем рубежа (T-0121); нет поля — не засчитана */
  rubezh?: true | undefined;
  /** очки эффективности лучшего забега (T-0294) — по ним ранжирована доска; нет поля — сервер до очков, `null` — в сезоне по времени очков в таблице нет */
  points?: number | null | undefined;
  /** стиль забега (T-0293): ось `t`, `k`, `h`, `c`, `b`; `null` — очков нет */
  style?: string | null | undefined;
  /** дивизион сезона (T-0295); `null` — места на доске сезона нет */
  division?: string | null | undefined;
}

/** Отношение смотрящего к игроку карточки. */
export type PlayerRelation = "self" | "friend" | "outgoing" | "incoming" | "none";

/**
 * Карточка игрока, `GET /api/v1/players/:publicId` (T-0247, Р48). Внутреннего `accountId` и id
 * площадки в ней нет — игрока называет публичный id. Числа читаются по доске смотрящего.
 */
export interface PlayerCard {
  publicId: string;
  name: string;
  photoUrl?: string | undefined;
  /** действующий облик героя */
  appearance: string;
  /** в кружке аватара фото площадки, а не голова облика */
  avatarPhoto?: true | undefined;
  /** знак у имени, как в строках списков */
  emblem?: PublicEmblem | undefined;
  /** `held` — сколько знаков держит, `top` — до пяти лучших по редкости */
  emblems: { held: number; top: PublicEmblem[] };
  level: number;
  /** мощь надетого снаряжения */
  power: number;
  /** место на доске текущего сезона глазами смотрящего; `null` — сезона или игрока в таблице нет */
  season: { place: number } | null;
  stats: { runs: number; totalKills: number; bestSurvivalSec: number };
  /** очки престижа за достижения */
  prestige: number;
  /** три любимых достижения витрины */
  favorites: { id: string; title: string | null; category: string }[];
  relation: PlayerRelation;
  /** VIP активен; нет поля — нет */
  vip?: true | undefined;
}

/** Своя строка доски: место и числа лучшего забега, даже если оно ниже показанных строк. */
export interface LeaderboardMe {
  rank: number;
  survivalSec: number;
  points?: number | null | undefined;
  style?: string | null | undefined;
  division?: string | null | undefined;
}

export interface Leaderboard {
  difficultyId: DifficultyId;
  entries: LeaderboardEntry[];
  /** своё место, даже если оно ниже показанных строк */
  me: LeaderboardMe | null;
  totalPlayers: number;
}

export interface RecentRun {
  /** по нему открывается лист забега; сервер до листа его не отдавал */
  runId?: string;
  difficultyId: DifficultyId;
  survivalSec: number;
  level: number;
  startingWeaponId: string;
  /** когда получен сервером, мс UTC */
  at: number;
}

/**
 * Что игроку открыто в клиенте. Решает сервер по праву аккаунта; скрытая
 * кнопка — не защита, и то, что трогает чужие данные, сервер проверяет сам.
 */
export interface ToolsAccess {
  admin: boolean;
  stressTest: boolean;
  devMode: boolean;
}

export interface RunProfile {
  runs: number;
  totalKills: number;
  totalSurvivalSec: number;
  best: Record<DifficultyId, { survivalSec: number; rank: number; points?: number | null } | null>;
  recent: RecentRun[];
  /** пролог пройден (T-0279): `false` — награда дня и задания закрыты; нет поля — сервер до пролога, разделы открыты */
  prologueDone?: boolean;
}

// --- Экономика / SKU, см. docs/05-game-design.md §5, docs/07-monetization-and-ads.md ---

export interface EconomyItemDef {
  id: string;
  kind: "skin" | "continue" | "character_unlock" | "ad_removal_pack" | "seasonal";
  priceByPlatform: Partial<Record<Platform, number>>;
}

export { createNoopPlatformUi } from "./platform-ui-noop";
