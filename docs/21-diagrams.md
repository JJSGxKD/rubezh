# Схемы: база данных и архитектурные связи

Единственное место, где живут диаграммы проекта. Формат — Mermaid: он
рендерится прямо в GitHub и в редакторах, лежит в git текстом, поэтому
изменения видны в диффе, а не скрыты внутри картинки.

## Правило поддержки

**Схема, отставшая от кода, хуже отсутствующей** — ей верят, а она врёт.
Отсюда требование:

1. Меняется схема БД — **в том же PR** обновляется §1.
2. Меняются связи между пакетами, модулями или сервисами — обновляется §2-§3.
3. Появляется новый значимый поток (новый способ оплаты, новая интеграция) —
   добавляется диаграмма в §4.
4. Проверка входит в подготовку PR (скилл `pre-pr`, шаг 5).

Пока схема БД маленькая, диаграммы ведутся руками. Когда таблиц станет
больше полутора десятков — подключаем генерацию ER-диаграммы из
`schema.prisma` и проверку в CI, что закоммиченная диаграмма совпадает со
сгенерированной. До этого автоматика дороже пользы.

Диаграммы отвечают на вопрос «как связано», а не «как устроено внутри» —
подробности живут в профильных документах, ссылки под каждой схемой.

---

## 1. База данных

### 1.1 Текущая схема (что есть в базе сегодня)

Соответствует `backend/api/prisma/schema.prisma`. Таблицы появляются вместе с
кодом, который в них пишет, а не лежат пустыми заранее.

```mermaid
erDiagram
    ACCOUNT {
        uuid account_id PK
        enum platform "telegram|max|vk|web"
        string platform_user_id "id на стороне площадки"
        string display_name
        string username "nullable"
        string photo_url "nullable"
        datetime created_at
        datetime last_seen_at
        datetime banned_at "nullable: отметка блокировки целиком для входа — из ACCOUNT_RESTRICTION"
        string ban_reason "nullable: текст игроку — что, до когда и почему"
        datetime tester_at "nullable: знак «Тестер» — играл до вайпа; ставится снимком, навсегда"
        string platform_name "nullable: ник с площадки как пришёл, до 256 знаков; обновляется при каждом входе, виден только в панели"
        datetime name_locked_at "nullable: ник закреплён модератором, вход display_name не перезаписывает"
        datetime supporter_at "nullable: знак «Меценат» (Р109, Р149) — когда подтверждён первый донат; снимается внешним возвратом, если других донатов нет"
        datetime prologue_done_at "nullable: пролог пройден (T-0279, Р151) — победа в нём; аккаунтам с забегами до выката миграция ставит дату выката. Пусто — «Награда дня» и «Задания» закрыты"
        string shown_emblem_id FK "nullable: знак у имени, который игрок выбрал носить (T-0235, Р149); пусто — по умолчанию. Держит ли он знак сейчас, сервер считает при чтении; вайп колонку не трогает"
        string appearance_id "nullable: облик героя, который игрок выбрал (T-0237, Р150); пусто — keeper. Владение обликом не хранится: сервер считает его при чтении; вайп колонку не трогает"
        boolean avatar_photo "в кружке аватара фото площадки, а не голова облика (T-0237, Р47); по умолчанию false"
        string public_id UK "публичный id игрока (T-0247, Р47): 12 строчных hex-знаков, уникален и не меняется; внутренний account_id наружу не уходит. Ставит репозиторий при создании, запасное значение — в базе; вайп колонку не трогает"
    }

    ACCOUNT ||--o{ ACCOUNT_ROLE : "имеет"
    ACCOUNT ||--o{ STAKEHOLDER_SHARE : "доли участника проекта: по строке на месяц начала (Р217)"
    ACCOUNT ||--o{ STAKEHOLDER_SHARE : "назначил долю: владелец"
    LEDGER_ACCOUNT ||--o{ LEDGER_LINE : "строки проводок по счёту (Р219)"
    LEDGER_ARTICLE ||--o{ LEDGER_ACCOUNT : "счета статьи по валютам: заводятся при первой проводке (Р220)"
    LEDGER_ARTICLE ||--o{ LEDGER_TEMPLATE : "статья расхода шаблона (Р220, T-0463)"
    LEDGER_ACCOUNT ||--o{ LEDGER_TEMPLATE : "счёт места хранения, с которого платит шаблон"
    LEDGER_TEMPLATE |o..o{ LEDGER_OPERATION : "черновик по шаблону на период: связь по template_id без внешнего ключа, на период один"
    LEDGER_ENTRY ||--|{ LEDGER_LINE : "строки проводки: в каждой валюте сумма — ноль"
    LEDGER_ENTRY |o--o| LEDGER_ENTRY : "сторно: ссылка на исходную, у исходной — не больше одного"
    LEDGER_OPERATION |o..o| LEDGER_ENTRY : "проведённая операция — проводка op:<id> по ключу источника, без внешнего ключа (Р220)"
    LEDGER_OPERATION ||--o| LEDGER_LOAN : "заём: условия появляются вместе с проводкой"
    LEDGER_ACCOUNT ||--o{ LEDGER_LOAN : "счёт-обязательство займа: у займов одного кредитора в одной валюте общий"
    LEDGER_PERIOD |o..o{ LEDGER_ENTRY : "месяц запирает журнал: проводка с period закрытого месяца отклоняется; связь по значению period, без внешнего ключа (Р222)"
    LEDGER_PERIOD |o..o{ LEDGER_CONFIRMATION : "решения участников по отчёту закрытого месяца; связь по значению period, без внешнего ключа (Р222, T-0469)"
    LEDGER_PERIOD |o..o{ LEDGER_OPERATION : "выплата за закрытый месяц: payout_period; первая выплата запрещает снятие закрытия (Р222, T-0469)"
    ACCOUNT ||--o{ RUN : "играет"
    ACCOUNT ||--o{ PURCHASE : "оплачивает"
    RUN |o--o{ PURCHASE : "продолжен за; вайп обнуляет ссылку"
    PURCHASE ||--o{ PURCHASE : "продлена"
    ACCOUNT ||--o{ ACCOUNT_SESSION : "запускает игру"
    ACCOUNT ||--o| ACQUISITION : "пришёл через"
    ACCOUNT ||--o| ACCOUNT_FUNNEL : "прошёл вехи"
    ACCOUNT ||--o| ACCOUNT_MESSAGING : "можно ли писать"
    ACCOUNT ||--o{ WALLET_ENTRY : "журнал кошелька"
    ACCOUNT ||--o{ WALLET_BALANCE : "баланс по ресурсу"
    ACCOUNT ||--o{ WALLET_DAILY : "начислено за сутки"
    ACCOUNT ||--o{ ITEM : "инвентарь"
    ITEM ||--o{ ITEM_EVENT : "журнал предмета"
    ACCOUNT ||--o{ RUN_BOOST : "бусты на забег"
    ACCOUNT ||--o| ACCOUNT_PROGRESS : "уровень и опыт"
    ACCOUNT ||--o| ACCOUNT_SETTINGS : "настройки для всех устройств"
    ACCOUNT ||--o{ NOTIFICATION : "лента уведомлений"
    ACCOUNT ||--o| DAILY_REWARD : "награда дня"
    ACCOUNT ||--o{ DAILY_DOUBLE : "удвоение награды дня за ролик: одно в сутки (T-0242)"
    ACCOUNT ||--o| CHANGELOG_SEEN : "открывал журнал обновлений"
    CHANGELOG_SOURCE |o--o| CHANGELOG_ENTRY : "строка пришла из PR"
    ACCOUNT ||--o{ RUN_REWARD : "награды за забеги"
    ACCOUNT ||--o| FRIEND_LINK : "ссылка дружбы"
    ACCOUNT ||--o{ FRIENDSHIP : "дружит (обе стороны пары)"
    ACCOUNT ||--o{ FRIEND_REQUEST : "заявки: от кого и кому"
    ACCOUNT ||--o{ FRIEND_GIFT : "подарки: от кого и кому"
    ACCOUNT ||--o| REFERRAL_BINDING : "кем приглашён — один раз"
    ACCOUNT ||--o{ REFERRAL_BINDING : "кого пригласил"
    ACCOUNT ||--o{ FRIEND_RETURN : "вернулся по ссылке друга / помог вернуть"
    ACCOUNT ||--o{ FRIEND_BONUS : "забранные ступени бонуса за друзей"
    LINK ||--o{ LINK_CLICK : "клики; краулеры превью и проверки доступности не пишутся"
    LINK_CLICK ||--o{ ACCOUNT_SESSION : "start_ref = click_id"
    LINK |o..o{ ACCOUNT_SESSION : "start_ref = auto_key, вид tagged (Р116), без внешнего ключа"
    LINK ||--o{ AD_CONVERSION : "конверсии в сеть ссылки"
    LINK_CLICK |o--o{ AD_CONVERSION : "клик, который привёл новичка; у запуска по прямой ссылке клика нет"
    ACCOUNT ||--o{ AD_CONVERSION : "новичок из рекламы"
    PURCHASE |o--o{ AD_CONVERSION : "оплата — первая или повторная покупка, по строке на назначение"
    FEATURE_FLAG }o..o{ ACCOUNT : "доля — хэш ключа и аккаунта, без хранения"
    BROADCAST ||--o{ BROADCAST_DELIVERY : "доставка каждому получателю"
    ACCOUNT ||--o{ BROADCAST_DELIVERY : "получал рассылки"
    BROADCAST }o..o| LINK : "кнопка — ссылка кампании, без внешнего ключа"
    ACCOUNT ||--o{ WHEEL_SPIN : "крутки колеса"
    ACCOUNT ||--o{ TASK_PROGRESS : "прогресс заданий по срокам"
    TASK_DEF ||--o{ TASK_PROGRESS : "цель каталога"
    ACCOUNT ||--o{ TASK_POINTS_CLAIM : "забранные ступени очков заданий"
    TASK_DEF ||--o{ TASK_PARTICIPANT : "игроки партнёрской цели"
    ACCOUNT ||--o{ TASK_PARTICIPANT : "переходы и выполнения партнёрских целей"
    MEDIA_IMAGE |o--o{ TASK_DEF : "картинка 1:1 партнёрской цели"
    MEDIA_IMAGE |o--o{ HOME_SLIDE : "картинка 1:1 слайда команды"
    MEDIA_IMAGE |o--o{ PARTNER_MATERIAL : "картинка баннера для партнёров"
    ACCOUNT ||--o{ TASK_RUN : "забеги, засчитанные заданиям"
    ACCOUNT ||--o| TEST_NOTICE : "принял предупреждение о тесте"
    AD_NETWORK ||--o{ AD_BLOCK : "блоки мест в кабинете сети"
    AD_NETWORK ||--o| NETWORK_TASK : "строка её заданий во вкладке «Партнёры»"
    AD_BLOCK ||--o{ AD_SESSION : "выдан в показ"
    ACCOUNT ||--o{ AD_SESSION : "показы рекламы"
    RUN ||--o{ RUN_AD_CONTINUE : "продолжен за рекламу"
    ACCOUNT ||--o{ RUN_AD_CONTINUE : "рекламные продолжения за сутки"
    RUN ||--o| RUN_AD_REROLL : "переброс карточек за рекламу: один на забег (T-0199)"
    ACCOUNT ||--o{ RUN_AD_REROLL : "рекламные перебросы карточек"
    RUN ||--o| RUN_AD_CHEST : "второй сундук клада за рекламу: один на забег (T-0327)"
    ACCOUNT ||--o{ RUN_AD_CHEST : "рекламные вторые сундуки клада"
    RUN ||--o{ RUN_GEM_CONTINUE : "продолжен за самоцветы"
    RUN ||--o| RUN_PROOF : "запись для проверки (T-0317)"
    ACCOUNT ||--o{ RUN_GEM_CONTINUE : "продолжения за самоцветы"
    ACCOUNT ||--o{ VIP_SUBSCRIPTION : "подписки VIP"
    PURCHASE ||--o| VIP_SUBSCRIPTION : "первая покупка — id подписки"
    VIP_SUBSCRIPTION ||--o{ VIP_PERIOD : "оплаченные периоды"
    PURCHASE ||--o| VIP_PERIOD : "период за оплату"
    PURCHASE ||--o| PURCHASE_COMPENSATION : "компенсация за сбой оплаты — одна на покупку (Р209)"
    ACCOUNT ||--o| VIP_DAILY : "самоцветы VIP дня"
    ACCOUNT ||--o{ SHOWCASE_OFFER : "витрина снаряжения на сутки"
    ACCOUNT ||--o| TESTER_COMPENSATION : "что вернуть тестеру после вайпа"
    SEASON ||--o{ SEASON_RESULT : "итоги аккаунтов по сложностям"
    SEASON ||--o{ SEASON_REWARD : "награды аккаунтов"
    ACCOUNT ||--o{ SEASON_RESULT : "место в закрытом сезоне"
    ACCOUNT ||--o{ SEASON_REWARD : "награда за сезон"
    NAME_RULE ||--o{ NAME_RULE_HIT_DAY : "считается по суткам"
    TASK_DEF ||--o| ACHIEVEMENT_RARITY : "редкость достижения: сколько игроков выполнили"
    ACCOUNT ||--o{ ACHIEVEMENT_FAVORITE : "до трёх любимых достижений"
    TASK_DEF ||--o{ ACHIEVEMENT_FAVORITE : "достижение в избранном"
    TASK_DEF |o--o{ ACCOUNT : "знак у имени, который игрок носит (shown_emblem_id)"
    ACCOUNT ||--o{ CODEX_ENTRY : "открытые записи кодекса врагов"
    ACCOUNT ||--o{ APPEARANCE_GRANT : "облики, выданные разово: куплены в наборе хранителя (T-0245)"
    PURCHASE |o--o{ APPEARANCE_GRANT : "за какую покупку выдан облик; возврат снимает его"
    ACCOUNT ||--o{ SECRET_FOUND : "найденные виды тайников рубежа"
    ACCOUNT ||--o{ BOT_CARD : "живые карточки бота: одна живая на вид"
    ACCOUNT ||--o{ PASS_PROGRESS : "очки пасса по месяцам"
    ACCOUNT ||--o{ PASS_CLAIM : "забранные награды пасса"
    ACCOUNT ||--o{ BOOST_CREDIT : "бусты-подарки"
    CONTENT_VERSION ||--o{ CONTENT_DRAFT : "черновик правит копию снимка версии-основы"
    CONTENT_DRAFT ||--o{ CONTENT_CHECK : "проверки черновика в sim-worker"
    CONTENT_VERSION ||--o{ CONTENT_CURRENT : "какая версия в игре у команды и у всех"
    ACCOUNT ||--o{ TASK_CHANNEL_WATCH : "окна перепроверки подписки после награды"
    TASK_DEF ||--o{ TASK_CHANNEL_WATCH : "задание, чья награда под наблюдением"
    PROMO_CAMPAIGN ||--|{ PROMO_CODE : "общий код или пачка"
    PROMO_CAMPAIGN ||--o{ PROMO_REDEMPTION : "активации"
    ACCOUNT ||--o{ PROMO_REDEMPTION : "активировал промокод"
    PARTNER ||--o{ PROMO_CAMPAIGN : "коды партнёра"
    PARTNER ||--o{ PARTNER_BINDING : "привёл игроков"
    ACCOUNT |o--o| PARTNER : "кабинет партнёра: аккаунт карточки, остаётся после закрытия"
    ACCOUNT ||--o| PARTNER_BINDING : "приведён партнёром"
    PROMO_CAMPAIGN ||--o{ PARTNER_BINDING : "чем привязан"
    PARTNER |o--o{ LINK : "ссылки партнёра: владелец задаётся при создании"
    PARTNER |o--o{ PARTNER_MATERIAL : "материалы команды для одного партнёра; пусто — для всех"
    LINK |o--o{ PARTNER_BINDING : "по какой ссылке; ссылка удалена — код пуст"
    ACCOUNT ||--o| TELEGRAM_AFFILIATE_MARK : "пришёл по партнёрке Telegram"
    ACCOUNT ||--o{ ACCOUNT_RESTRICTION : "ограничения игрока"
    ACCOUNT |o--o{ ACCOUNT_RESTRICTION : "наложил и снял — команда"
    ACCOUNT ||--o{ BOT_MENTION_TASK : "задания «юзернейм бота»: имя и bio"
    ACCOUNT ||--o{ EXTERNAL_IDENTITY : "связь с аккаунтом MAX или VK для заданий «подпишись через бота»"

    RUN {
        string run_id PK "ключ идемпотентности от клиента"
        uuid account_id FK
        enum status "started|finished"
        enum difficulty "easy|normal|hard"
        enum mode "endless|prologue: пролог — вне рейтинга и заданий (T-0279); без поля от старого клиента — endless"
        string starting_weapon_id
        string content_hash
        datetime started_at "nullable: по часам сервера; старт не дошёл — пусто"
        datetime finished_at "nullable"
        enum outcome "nullable: died|abandoned"
        float survival_sec "nullable"
        int level "nullable"
        int enemies_killed "nullable"
        json weapons "nullable: id, уровень и урон к концу"
        json details "nullable: навыки, получено урона, опыт, отрезок, пятёрка врагов, счётчики итога (боссы, элиты, сундуки, кристаллы) — лист забега и задания"
        boolean cheats
        float[] continues "секунда каждого второго шанса"
        boolean ranked "в рейтинге: вердикт ok, без читов, рейтинг игроку не закрыт"
        string rating_restricted "nullable: notified|silent — сдан под ограничением рейтинга, в рейтинг не идёт и потом"
        enum verdict "nullable: ok|suspicious|rejected"
        string[] verdict_reasons
        boolean rubezh_reached "страж рубежа пришёл (со слов итога); победу засчитывает вердикт ok"
        int rubezh_cleared_sec "nullable: секунда, на которой пал страж (T-0121)"
        string modifier_id "nullable: hurry|inverse — модификатор забега (T-0122); с ним забег вне рейтинга, награда ×1,25"
        int points "nullable: очки эффективности (T-0293); null — пролог, обучение, сбой подсчёта"
        jsonb axes "nullable: индексы осей t, k, h, c, b с тремя знаками, 1 — ровно ожидаемое"
        string style "nullable: ключ сильнейшей оси: t, k, h, c или b"
        string band "nullable: полоса силы ожидаемого: novice…full"
        jsonb score_input "nullable: сила на старте, журнал охоты, оценка сборки — для runs:rescore"
        string review_outcome "nullable: honest|annulled — решение разбора (Р203)"
        datetime reviewed_at "nullable"
        uuid reviewed_by "nullable: кто решил, без FK"
        string replay_verdict "nullable: pending|match|mismatch|content_mismatch|not_replayable|broken|timeout|no_proof — перепроверка повтором (T-0319); null — повтор не нужен"
        int replay_diverged_tick "nullable: тик первого расхождения"
        datetime replayed_at "nullable: когда записан исход"
        boolean replay_required "обязательный повтор (верх, рубин и золото, эпическая добыча, Страж), а не выборка"
        int replay_attempt "номер попытки: растёт по «Повторить снова», входит в id задания"
        datetime replay_queued_at "nullable: когда задание поставлено в очередь replay"
        json replay_result "nullable: { reason, replayed, durationMs } воркера — таблица «заявлено / повтор»"
    }

    ACCOUNT_SESSION {
        uuid session_id PK
        uuid account_id FK
        enum platform
        enum place "miniapp|web|channel: channel — /start бота"
        enum start_kind "organic|click|invite|telegram_affiliate|friend|notification|link|tagged|unknown"
        string start_param "nullable: из подписанного initData, до 512 знаков; у прямой ссылки сети — l-<код>_<метки>"
        string start_ref "nullable: код клика, id партнёра Telegram, набор пар ссылки с метками"
        string client_platform "nullable: подсказка клиента"
        string client_version "nullable"
        enum device_class "mobile|desktop|web|unknown"
        string os
        string ip_prefix "nullable: /24 или /48, не адрес"
        datetime started_at
    }

    ACQUISITION {
        uuid account_id PK,FK
        datetime first_at "самая ранняя сессия"
        enum first_start_kind
        string first_start_param "nullable: до 512 знаков"
        string first_start_ref "nullable"
        string first_client_platform "nullable"
        enum first_device_class
        datetime last_seen_at
        datetime last_touch_at "nullable: последняя сессия по ссылке"
        enum last_start_kind "nullable"
        string last_start_param "nullable: до 512 знаков"
        string last_start_ref "nullable"
    }

    ACCOUNT_FUNNEL {
        uuid account_id PK,FK
        datetime entered_at "nullable: вошёл в канал площадки"
        datetime app_opened_at "nullable: полная регистрация"
        datetime first_run_started_at "nullable"
        datetime first_run_finished_at "nullable"
        int runs_recorded "счётчик для вех второго и пятого"
        datetime runs_2_at "nullable"
        datetime runs_5_at "nullable"
        datetime returned_d1_at "nullable: по московским суткам"
        datetime returned_d7_at "nullable"
        datetime first_purchase_at "nullable: только настоящая оплата"
    }

    ACCOUNT_MESSAGING {
        uuid account_id PK,FK
        boolean can_message
        enum reason "entered|write_access|blocked|unblocked"
        datetime changed_at "побеждает более позднее событие"
    }

    WALLET_ENTRY {
        uuid entry_id PK
        uuid account_id FK
        enum resource "coins|gems|shard_common…shard_mythic"
        bigint amount "со знаком, 0 — упёрлось в потолок"
        string reason "run_reward, purchase, unlock, admin_adjust…"
        string source "nullable: забег, покупка, admin:<кто>"
        string idempotency_key UK "повтор упирается в индекс"
        datetime created_at
    }

    WALLET_BALANCE {
        uuid account_id PK,FK
        enum resource PK
        bigint balance "не меньше нуля, проекция журнала"
        datetime updated_at
    }

    ITEM {
        uuid item_id PK
        uuid account_id FK
        enum slot "weapon|amulet|gloves|armor|belt|boots"
        enum rarity "common…mythic"
        int level
        bigint seed "зерно броска, Р14"
        json rolls "броски свойств, не значения"
        boolean equipped "в слоте один — частичный уникальный индекс"
        string source "loot:<runId>, merge:<ключ>"
        datetime removed_at "nullable: разобран или объединён"
        datetime seen_at "nullable: лист не открывали — новый, знак арсенала"
    }

    RUN_BOOST {
        string run_id PK "одна покупка на забег"
        uuid account_id FK
        string_array boosts "id бустов контента движка"
        json cost "сколько списано: coins, gems; и paid_with — чем оплачен каждый буст: credit (подарок пасса) или coins/gems"
        datetime created_at
        datetime refunded_at "nullable: забег так и не начался"
    }

    ITEM_EVENT {
        uuid event_id PK
        uuid item_id FK
        uuid account_id FK
        string kind "obtained|equipped|upgraded|rerolled|salvaged|merged…"
        json payload "цена, зерно, было и стало"
        string idempotency_key UK "повтор упирается в индекс"
        datetime created_at
    }

    FX_QUOTE {
        string source PK
        string currency PK "код ядра: RUB, GRAM, XTR…"
        decimal usd_per_unit "numeric(80,50): цена единицы в долларах"
        datetime observed_at "когда курс видели у источника"
        datetime saved_at
    }

    FX_RATE_CURRENT {
        string currency PK
        decimal usd_per_unit
        string_array sources "голоса медианы"
        datetime observed_at "по нему считается свежесть"
        datetime accepted_at
    }

    FX_RATE_HISTORY {
        uuid id PK
        string currency
        decimal usd_per_unit
        string_array sources
        datetime observed_at
        datetime accepted_at "неизменный курс — не чаще раза в час"
    }

    FX_MANUAL_RATE {
        uuid id PK
        string currency "только валюты площадок"
        string purpose "price — игроку, payout — нам"
        decimal price "цена единицы в валюте котировки"
        string quote "USD, EUR, RUB: звезда игроку — в рублях"
        string set_by "кто поставил — и в аудите"
        datetime set_at
        datetime expires_at "просрочен — алерт и вне снимка"
        string note
    }

    FX_SNAPSHOT {
        uuid id PK "на него ссылаются цена и платёж"
        datetime taken_at
        json rates "цены для игрока, десятичные строкой"
        json payout "курсы выплаты валют площадок"
    }

    FX_SOURCE_STATE {
        string source PK
        string month "ГГГГ-ММ по UTC"
        int used "запросов в этом месяце"
        datetime paused_until "nullable: после 429"
        datetime next_poll_at
    }

    FX_SOURCE_LIMIT {
        string source PK "строки нет — тариф из кода"
        int per_month "nullable: запросов в месяц по UTC, null — без лимита"
        string note "причина правки, и в аудите"
        uuid updated_by "кто поменял в панели"
        datetime updated_at
    }

    ACCOUNT_PROGRESS {
        uuid account_id PK,FK
        bigint xp "только растёт"
        int level "по кривой из progress-rules.ts"
        datetime updated_at
    }

    ACCOUNT_SETTINGS {
        uuid account_id PK,FK
        int version "версия набора ключей у последнего писавшего"
        json values "ключ: значение и когда выбрано, мс UTC"
        datetime updated_at
    }

    NOTIFICATION {
        uuid notification_id PK
        uuid account_id FK
        string kind "вид: friend_request, friend_gift, rare_loot, boosts_refunded, team_message, purchase_support, app_update, task_unsubscribed, pass_closed, finance_report, finance_payout"
        json payload "данные вида, по его схеме"
        string dedupe_key "одно событие — одно уведомление: уникален у аккаунта"
        datetime created_at
        datetime read_at "nullable: не прочитано"
        enum bot_outcome "nullable: sent|blocked|failed — дубль в бота"
        datetime bot_at "nullable"
    }

    DAILY_REWARD {
        uuid account_id PK
        int claimed_days "сколько дней забрано всего: день недели и ступень — отсюда"
        date last_claim_day "игровые сутки по Москве последнего забора"
        datetime updated_at
    }

    DAILY_DOUBLE {
        uuid account_id PK "каскад с аккаунтом; вместе с game_day"
        date game_day PK "игровые сутки по Москве удвоения"
        int day_number "номер удвоенного дня по порядку забора"
        string session_id UK "сессия показа места daily_double; без FK — модуль рекламы"
        int coins "начислено вторым разом"
        int shards
        datetime created_at
    }

    CHANGELOG_ENTRY {
        uuid entry_id PK
        string version "X.Y.Z; рядом три числа для порядка — проверка базы не даёт им разойтись"
        enum platforms "массив Platform; пусто — все площадки"
        enum kind "added|changed|fixed"
        string text "одно изменение, до 500 символов"
        datetime published_at "nullable: черновик"
        datetime created_at
        datetime updated_at
        uuid updated_by "nullable, без FK"
    }

    CHANGELOG_RELEASE {
        string version PK
        enum platforms "кому раздавать: площадки опубликованных строк версии"
        datetime published_at "последняя публикация — поколение раздачи"
        uuid cursor "nullable: последний аккаунт, которому раздали"
        datetime done_at "nullable: раздача не закончена"
    }

    CHANGELOG_SEEN {
        uuid account_id PK
        datetime seen_at "когда открывал журнал; только растёт"
    }

    CHANGELOG_SOURCE {
        string source_key PK "pr-<номер>-<строка>: раздел «Для игроков» влитого PR"
        uuid entry_id FK "nullable, unique: строку удалили в панели — ключ остаётся"
        datetime imported_at
    }

    RUN_REWARD {
        string run_id PK "повтор задания упирается в ключ"
        uuid account_id FK
        int coins "по формуле забега"
        int coins_credited "nullable: пусто, пока монеты не в кошельке"
        int xp
        int level_before
        int level_after
        string skipped "nullable: too_short, cheats, rejected"
        datetime created_at
        string double_session_id UK "nullable: сессия показа удвоения за рекламу, одна на забег"
        datetime doubled_at "nullable: удвоение начислено; только с сессией"
    }

    WALLET_DAILY {
        uuid account_id PK,FK
        enum resource PK
        string reason PK
        date day PK "игровые сутки, по Москве"
        bigint granted "блокируется на время начисления"
    }

    PURCHASE {
        uuid purchase_id PK "он же payload счёта"
        uuid account_id FK "Restrict: деньги не уходят вместе с аккаунтом"
        enum product "continue_run|shop_item|vip|donation"
        string run_id FK "nullable: только у второго шанса; SetNull — вайп стирает забеги, покупка остаётся; UK вместе с continue_no"
        int continue_no "nullable: какое продолжение забега, с единицы"
        float elapsed_sec "nullable: секунда забега, по которой посчитана цена"
        string sku "nullable: товар каталога магазина, план VIP или donation у доната — пусто только у continue_run"
        string once_key UK "nullable: разовый товар — одна строка на товар и аккаунт"
        int price_stars "цена по правилу Р5.1 — её видит игрок"
        int charged_stars "сколько списано: в тестовом режиме — одна звезда"
        enum mode "live|test"
        enum status "pending|paid|refunded"
        string telegram_charge_id UK "nullable: id оплаты в Telegram"
        datetime invoiced_at "когда выставлен последний счёт"
        datetime checkout_at "nullable: последняя предварительная проверка (Р209)"
        string checkout_refusal "nullable: отказ этой проверки"
        datetime paid_at "nullable: продолжение выдано"
        enum refund_reason "nullable: test_mode|unused|external|undeliverable|manual"
        datetime refund_requested_at "nullable"
        datetime refunded_at "nullable"
        datetime fulfilled_at "nullable: товар магазина выдан журналом кошелька, период VIP — записан"
        uuid renewal_of FK "nullable: продление подписки — первая её покупка, по счёту которой площадка списывает периоды"
    }

    ACCOUNT_ROLE {
        uuid account_id PK,FK
        enum role PK "owner|admin|game_designer|moderator|marketer|finance|analyst|stakeholder|partner"
        uuid granted_by "nullable: выдано на старте по списку в окружении"
        datetime granted_at
    }

    AUDIT_ENTRY {
        uuid entry_id PK
        uuid actor_account_id "nullable: действие системы, а не человека"
        string action "roles.assign, roles.revoke, …"
        string target "nullable"
        json before "nullable"
        json after "nullable"
        datetime created_at
    }

    FEATURE_FLAG {
        string key PK "shop.v2"
        boolean enabled
        enum platforms "пусто — все площадки"
        int percent "доля игроков, 0–100"
        string note "nullable"
        uuid updated_by "nullable, без внешнего ключа"
        datetime updated_at
    }

    APP_SETTING {
        string key PK "notify.chat.general — ключ из каталога в коде"
        json value "по схеме ключа, разбирается при чтении"
        uuid updated_by "nullable, без внешнего ключа"
        datetime updated_at
    }

    ANALYTICS_EVENT {
        uuid event_id PK
        string event_type
        int schema_version
        string install_id "устройство"
        string platform_user_id "nullable, только при проверенной подписи"
        string session_id
        enum platform
        string app_version
        json payload
        datetime occurred_at
        datetime received_at
    }

    DIAGNOSTIC_REPORT {
        uuid report_id PK
        enum kind "bench|run"
        string install_id
        string platform_user_id "nullable"
        enum platform
        json device
        json summary
        json payload
        datetime occurred_at
        datetime received_at
    }

    FEEDBACK {
        uuid feedback_id PK
        string install_id
        string platform_user_id "nullable"
        json answers "ответы опроса"
        string text
        int runs "забегов к моменту отзыва"
        datetime created_at
    }

    DATA_EXPORT {
        uuid export_id PK
        enum source "bot|cli"
        string requested_by "Telegram ID администратора"
        enum status
        datetime period_to
        datetime created_at
    }

    FRIEND_LINK {
        string code PK "случайный, ключ к строке — не данные"
        uuid account_id FK,UK "одна ссылка на аккаунт, постоянная"
        datetime created_at
    }

    FRIENDSHIP {
        uuid account_a PK,FK "меньший идентификатор пары, CHECK a < b"
        uuid account_b PK,FK
        enum source "link|request"
        datetime created_at
    }

    FRIEND_REQUEST {
        uuid from_account_id PK,FK
        uuid to_account_id PK,FK "CHECK: не самому себе"
        datetime created_at "принятая или отклонённая — удаляется"
    }

    FRIEND_GIFT {
        uuid from_account_id PK,FK
        uuid to_account_id PK,FK
        date day PK "игровые сутки по Москве: второй подарок дня — в ключ"
        datetime created_at
        datetime claimed_at "nullable: ещё не забран"
    }

    FRIEND_BONUS {
        uuid account_id PK,FK
        int friends PK "порог ступени: каждая один раз навсегда"
        int coins "сколько обещала ступень в момент забора"
        datetime claimed_at
    }

    REFERRAL_BINDING {
        uuid referred_account_id PK,FK "привязка одна и навсегда"
        uuid referrer_account_id FK "CHECK: не сам себе"
        enum status "bound|activated|rejected"
        datetime bound_at
        datetime activated_at "nullable"
        string reject_reason "nullable: same_network, moderator"
    }

    FRIEND_RETURN {
        uuid returned_account_id PK,FK "CHECK: не сам себе"
        uuid friend_account_id PK,FK
        int period PK "сутки эпохи / длина периода: пара — раз в период"
        datetime returned_at
        datetime rewarded_at "nullable: ещё не сыграл"
    }

    LINK {
        string code PK "случайный: /r/<код>"
        enum platform "куда ведёт прямой режим"
        string campaign
        string source "nullable"
        string medium "nullable"
        string network "nullable: adsgram — сеть, куда уходят конверсии; CHECK"
        string registration_on "first_run|launch: что сеть считает регистрацией"
        string target "app|bot|landing: куда ведёт, по умолчанию app (Р95)"
        uuid partner_id FK "nullable: владелец-партнёр, ссылка команды — пусто; не меняется; партнёра со ссылками не удалить"
        boolean auto "источник заведён сам по параметру запуска (Р116)"
        string auto_key UK "nullable: канонический набор известных пар src-…_cmp-…"
        string partner_tag "nullable: метка prt-… (Р116), не владелец; к карточке партнёра не привязана"
        string title "nullable: название из панели; пусто — показывается кампания"
        datetime hidden_at "nullable: скрыт в панели; запуски по нему считаются"
        string postback_url "nullable: адрес постбэка с макросами (T-0070); пусто — у ссылки своего адреса нет, действует общий адрес партнёра"
        datetime postback_since "nullable: с какого времени по кликам действует адрес; CHECK: задан тогда и только тогда, когда задан адрес"
        string_array postback_events "по умолчанию registration; CHECK: только registration, purchase_first, purchase_repeat, d1_return"
        uuid created_by "nullable, без внешнего ключа"
        datetime created_at
    }

    LINK_CLICK {
        string click_id PK "уходит в параметр запуска c-<код>"
        string link_code FK
        datetime at
        string utm_source "nullable, и прочие utm_*"
        string referer_host "nullable: только хост"
        string device_class "nullable"
        string ip_prefix "nullable: подсеть, не адрес"
        string language "nullable"
        json network_params "nullable: подставленные сетью макросы и, у ссылки с партнёром или адресом постбэка, click_id и sub1…sub5; обнуляются через 31 сутки"
    }

    AD_CONVERSION {
        uuid conversion_id PK "идентификатор события для приёмника: один на событие и назначение"
        string network "имя назначения, как destination: колонка нужна откату кода"
        string destination "adsgram|s2s|partner; CHECK. s2s — адрес ссылки без владельца, partner — адрес ссылки партнёра или общий адрес партнёра (T-0070)"
        string link_code FK
        string click_id FK "nullable: пуст у запуска по прямой ссылке; с целью и назначением при цели 1, 2, 4 уникален: одна регистрация, первая покупка и возврат на клик, а без клика — на аккаунт"
        uuid account_id FK
        int goal "код события: 1 регистрация, 2 первая покупка, 3 повторная, 4 возврат на следующий день; CHECK 1–4"
        uuid purchase_id FK "nullable, уникален с назначением: у целей 2 и 3 — всегда, у остальных — никогда"
        enum status "pending|sent|failed|skipped"
        string reason "nullable: no_token, team, no_macros, no_address (адрес постбэка снят), no_click_id (в шаблоне {click_id}, а в клике его не было)"
        int attempts
        datetime next_attempt_at "очередь отправки"
        int http_status "nullable: последний ответ сети"
        string last_error "nullable: ответ сети, без токена"
        datetime created_at
        datetime sent_at "nullable: есть ровно у отправленной, CHECK"
        json network_params "nullable: метки сети с прямого запуска, как у link_click; у конверсии по клику пусто; обнуляются через 31 сутки"
    }

    FEATURE_FLAG {
        string key PK "shop.v2: читает игра"
        bool enabled
        enum_array platforms "пусто — все площадки"
        int percent "0–100, CHECK в базе"
        string note "nullable"
        uuid updated_by "nullable, без внешнего ключа"
        datetime updated_at
    }

    BROADCAST {
        uuid broadcast_id PK
        string title
        enum platform "бот какой площадки пишет"
        string text "до 4096, неизменен после старта"
        string format "plain|rich: простой текст или ограниченный Markdown (T-0403)"
        string button_text "nullable"
        string tested_hash "nullable: отпечаток редакции, ушедшей тестом себе оформленной"
        string button_url "nullable: /r/<код> на домене клиента"
        string link_code "nullable: ссылка кампании рассылки"
        json segment "фильтры аудитории, разбираются схемой"
        enum status "draft|sending|paused|done|cancelled"
        int audience "nullable: набрано на старте"
        uuid created_by "без внешнего ключа, как и approved_by, started_by"
        datetime started_at "nullable"
        datetime finished_at "nullable"
    }

    BROADCAST_DELIVERY {
        uuid broadcast_id PK,FK
        uuid account_id PK,FK "пара — ключ: дважды не напишет"
        enum status "queued|sent|blocked|failed"
        int attempts "сколько раз площадка просила подождать"
        string error "nullable: код отказа"
        datetime sent_at "nullable"
        datetime claimed_until "nullable: срок захвата заданием очереди"
    }

    WHEEL_SPIN {
        uuid spin_id PK "ключ начисления в кошельке"
        uuid account_id FK
        enum source "free|ad; бесплатная — одна в сутки: частичный уникальный индекс"
        date game_day "игровые сутки по Москве"
        int sector "номер на экране, по часовой от стрелки"
        enum resource "coins|shard_common|shard_uncommon"
        int amount "сколько выпало, больше нуля"
        datetime created_at
        datetime granted_at "nullable: выпало, но кошелёк ещё не начислил"
        string ad_session_id UK "nullable: сессия показа крутки за рекламу, одна крутка на сессию"
    }

    TASK_DEF {
        string task_id PK "правится из панели; не удаляется, а выключается"
        enum period "daily|weekly|achievement"
        string kind "вид цели: runs, kills, survive_sec, best_survival_sec, run_level, xp_collected, weapon_runs, element_runs, difficulty_runs, difficulty_survive_sec, boost_runs, boss_kills, elite_kills, chests_opened, crystals_collected, evolution_runs, no_hit_sec, no_kill_sec, element_kills; состояния игрока, которые забег не двигает, — friends, account_level, weapon_masters (цель считается по числу «Мастеров оружия»); партнёрские — channel, link, bot; знаки без прогресса — status, season"
        json params "nullable: ровно у партнёрских — ссылка, площадка, у channel — канал"
        string tier "nullable: ступень пула ротации easy|medium|hard, только у daily и weekly (CHECK); null — в игре всегда"
        json filter "nullable: оружие, стихия или сложность цели забега (weapon_runs, element_runs, element_kills, difficulty_runs, difficulty_survive_sec); схема в коде, не params — партнёрскую цель отличает params"
        int target "больше нуля"
        string title "nullable: текст по виду цели у клиента"
        int coins
        int gems
        int shards "обычные осколки; награда не пустая"
        int pass_points "очки батл-пасса (WP26)"
        int completion_limit "nullable: сколько игроков получат награду партнёрской цели (Р82), 1–1 000 000"
        int completions "игроков, выполнивших цель; растёт под блокировкой строки"
        string image_id FK "nullable: картинка 1:1 партнёрской цели (Р82); пока ссылается — картинку не удалить"
        string category "nullable: combat|collection|mastery|friends, только у достижений; status|season — у знаков статуса и сезона, парой с одноимённым видом (CHECK)"
        string ladder "nullable: лестница достижений; вместе с rung (CHECK)"
        smallint rung "nullable: ступень лестницы с единицы; вместе с ladder (CHECK)"
        boolean hidden "скрытое, пока не выполнено; нужна подсказка hint (CHECK)"
        string hint "nullable, до 120 знаков: что видит игрок у закрытого скрытого"
        int prestige "очки престижа за выполненное достижение; у daily и weekly — ноль (CHECK)"
        string emblem_tier "nullable: редкость знака у имени (T-0235) — common|uncommon|rare|epic|legendary|mythic, team («Команда») или partner («Партнёр», T-0480); только у достижений (CHECK); null — знака нет"
        string customer "nullable, до 80 знаков: кто платит за партнёрское задание (Р138); null — задание своё; только у партнёрской цели (CHECK)"
        string pay_model "nullable: cpa — за выполнение, rs — доля дохода; null вместе с customer (CHECK)"
        int rate "nullable: у cpa — центы доллара за выполнение, 1–100 000; у rs — сотые доли процента, 1–10 000; вместе с pay_model (CHECK)"
        smallint hold_days "0, 1, 3 или 7: после скольких суток удержания выполнение оплачивается; 0 — сразу; не ноль только у подписки на канал (схема)"
        int sort
        boolean active
        datetime created_at
        datetime updated_at
        uuid updated_by "nullable, без FK: null — строка из миграции"
    }

    MEDIA_IMAGE {
        string image_id PK "SHA-256 содержимого: одинаковый файл — одна строка и один адрес"
        string content_type "только image/webp"
        int width
        int height
        int size_bytes "до 200 КБ, равен длине data"
        bytea data "хранение EXTERNAL: WebP уже сжат"
        datetime created_at
        uuid created_by "nullable, без FK: картинка переживает аккаунт"
        string view_permission "nullable: право на показ закрытой картинки (ledger.view у снимка чека, T-0462); пусто — открыта"
    }

    HOME_SLIDE {
        uuid slide_id PK
        string title "одна строка, до 32 знаков"
        string text "одна строка, до 40 знаков"
        string image_id FK "nullable: картинка 1:1; нет — значок icon"
        string icon "megaphone, gift, trophy, calendar, sparkles"
        string target_kind "screen или link — CHECK: ровно одно из target_screen и target_url"
        string target_screen "nullable: экран игры из списка"
        string target_url "nullable: только https"
        enum_array platforms "Platform[], не пусто"
        string audience "all, newbies, payers, nonpayers, vip"
        boolean pinned "первым в карусели — раньше акции"
        int position "место в своей группе (pinned / нет); меняется запросом порядка"
        datetime starts_at
        datetime ends_at "позже starts_at; не дольше 60 дней — сервис"
        datetime created_at
        uuid created_by "без FK: запись переживает аккаунт"
        datetime updated_at
        uuid updated_by "без FK"
        datetime archived_at "nullable: снят; строка не удаляется"
        uuid archived_by "nullable, вместе с archived_at"
    }

    TASK_PARTICIPANT {
        string task_id PK,FK "только партнёрские цели"
        uuid account_id PK,FK "одна строка на игрока, а не на срок"
        datetime opened_at "nullable: последний переход до исчерпания — начало мягкого часа"
        datetime completed_at "nullable: первое выполнение, место занято"
    }

    TASK_PROGRESS {
        uuid account_id PK,FK
        string task_id PK,FK
        date period_start PK "сутки или понедельник по Москве; у достижений — общий день"
        int value "не больше цели"
        int target "цель на момент последнего движения"
        datetime completed_at "nullable"
        datetime claimed_at "nullable: только у выполненного"
        datetime updated_at
    }

    TASK_POINTS_CLAIM {
        uuid account_id PK,FK
        enum period PK "daily или weekly (CHECK)"
        date period_start PK "начало суток или понедельник по Москве: прошлый срок не забирается"
        int points PK "порог ступени, больше нуля (CHECK)"
        datetime claimed_at
    }

    TASK_RUN {
        string run_id PK "забег засчитан заданиям однажды"
        uuid account_id FK
        datetime applied_at
    }

    TEST_NOTICE {
        uuid account_id PK,FK
        int version "последняя принятая версия текста, с первой"
        datetime accepted_at "когда принята эта версия"
        datetime first_accepted_at "первое принятие — не переписывается"
    }

    AD_NETWORK {
        string network_key PK "adsgram, richads, taddy"
        string name
        boolean active "из миграции — выключены"
        int priority "меньше — раньше в круге"
        json keys "публичные ключи по профилю сети: pubId, appId; объект"
        datetime updated_at
    }

    NETWORK_TASK {
        string network_key PK "FK ad_network; строки заводит миграция"
        boolean active "выключено — строки сети у игроков нет"
        int daily_cap "1–50 заданий за игровые сутки"
        int pause_min "5–1440 минут после выполненного"
        int coins
        int gems
        int shards "обычные осколки; награда не пустая"
        datetime updated_at
        uuid updated_by "nullable, без FK: null — строка из миграции"
    }

    AD_BLOCK {
        uuid block_id PK
        string network_key FK
        enum place "second_chance|wheel_spin|run_double|card_reroll|daily_double|clad_chest|task|interstitial"
        string external_id "nullable: блок в кабинете сети; нет — показ по ключам сети"
        enum success "view|click|cpa — условие успеха"
        boolean active
        enum_array platforms "пусто — все площадки"
        string_array devices "android, ios, desktop, web; пусто — все"
        datetime created_at
        datetime updated_at
        uuid updated_by "nullable, без FK"
        datetime archived_at "nullable: убран «В архив» (Р200), блок выключен; null — не в архиве"
    }

    AD_SESSION {
        string session_id PK "12 случайных байт, не токен"
        uuid account_id FK
        enum place
        uuid block_id FK "nullable: сессия пропуска рекламы (VIP) — без блока и ролика"
        string network_key "копией: круг сетей без соединения; у пропуска — его имя"
        enum success
        enum status "pending|shown|completed|claimed|failed|expired"
        datetime created_at
        datetime shown_at "nullable"
        datetime clicked_at "nullable"
        datetime completed_at "nullable: условие успеха выполнено"
        datetime claimed_at "nullable: только у выполненной"
        datetime failed_at "nullable"
        string fail_reason "nullable: код отказа SDK или сети с API"
        datetime expires_at "позже created_at"
        string creative_id "nullable: креатив сети с API — по нему сервер отмечает сети показ и досмотр"
        int view_sec "nullable: досмотр креатива — не раньше стольких секунд от выдачи"
    }

    RUN_AD_CONTINUE {
        string run_id PK "FK на run; вместе с continue_no"
        int continue_no PK "какое по счёту продолжение забега, от 1"
        uuid account_id FK "суточный потолок рекламных продолжений (Р4)"
        string session_id UK "сессия показа места second_chance; без FK — модуль рекламы"
        string network_key "сеть показа; у пропуска VIP — его имя"
        datetime granted_at
    }

    RUN_AD_REROLL {
        string run_id PK "FK на run (каскад): рекламный переброс один на забег"
        uuid account_id FK "каскад с аккаунтом"
        string session_id UK "сессия показа места card_reroll; без FK — модуль рекламы"
        string network_key "сеть показа; у пропуска VIP — его имя"
        datetime granted_at
    }

    RUN_AD_CHEST {
        string run_id PK "FK на run (каскад): второй сундук клада за рекламу один на забег"
        uuid account_id FK "каскад с аккаунтом"
        string session_id UK "сессия показа места clad_chest; без FK — модуль рекламы"
        string network_key "сеть показа; у пропуска VIP — его имя"
        datetime granted_at
    }

    RUN_GEM_CONTINUE {
        string run_id PK "FK на run (каскад); вместе с continue_no"
        int continue_no PK "какое по счёту продолжение забега, от 1"
        uuid account_id FK "каскад с аккаунтом"
        float elapsed_sec "секунда забега, по которой посчитана цена; по ней итог сверяется с оплатой (Р5.2)"
        int price_gems "списано самоцветов, больше нуля; списание — запись wallet_entry с причиной continue в той же транзакции"
        datetime granted_at
    }

    RUN_PROOF {
        string run_id PK,FK "FK на run (каскад): одна запись на забег"
        bytea proof "gzip от JSON записи run-proof-v1: до 64 КБ сжатой, до 512 КБ распакованной"
        int size_bytes "сжатые байты, от 1 до 65536"
        datetime received_at
        datetime keep_until "received_at + 7 дней; у совпавших обязательных и у разошедшихся — 180 (T-0319); очистка раз в час удаляет просроченные пачками по 1000"
    }

    VIP_SUBSCRIPTION {
        uuid subscription_id PK,FK "первая покупка: по её счёту площадка списывает периоды"
        uuid account_id FK
        enum renewal "on|cancelled|failed"
        enum cancelled_by "nullable: player|game — ровно у cancelled"
        datetime created_at
        datetime updated_at "оплата продления старше отмены её не перебивает"
    }

    VIP_PERIOD {
        uuid purchase_id PK,FK "одна оплата — один период"
        uuid subscription_id FK
        uuid account_id FK
        datetime starts_at "конец прежнего периода, если он не кончился к оплате, иначе оплата"
        datetime ends_at "позже starts_at; конец VIP — самый поздний"
        datetime created_at
    }

    VIP_DAILY {
        uuid account_id PK,FK
        date last_day "московские сутки последнего забора"
        datetime updated_at
    }

    SHOWCASE_OFFER {
        uuid offer_id PK
        uuid account_id FK
        date game_day "московские сутки; UK вместе с account_id и position"
        int position "место на витрине"
        enum slot
        enum rarity
        int level "1..30"
        bigint seed "зерно бросков, как у предмета"
        json rolls "броски: купленное совпадает с показанным"
        int price_gems "больше нуля; цена на момент выставления"
        datetime created_at
        datetime sold_at "nullable"
        uuid item_id "nullable, без FK: купленный предмет; есть ровно у проданного"
    }

    SHOP_PROMO {
        uuid promo_id PK
        string sku "товар каталога в коде, без FK"
        int percent "5..80 — скидка от цены каталога"
        datetime starts_at
        datetime ends_at "позже начала; не дольше 14 дней"
        string title "nullable: подпись баннера"
        datetime created_at
        uuid created_by "без FK: кто завёл"
        datetime cancelled_at "nullable: снята раньше срока"
        uuid cancelled_by "nullable, есть ровно у снятой"
    }

    PROMO_CAMPAIGN {
        uuid campaign_id PK
        string title "для команды, игрок не видит"
        string kind "shared|batch"
        json reward "coins, gems, shard_common, shard_uncommon"
        string message "nullable: текст игроку после активации"
        int max_redemptions "nullable у shared; у batch — число кодов"
        int redeemed "не больше max_redemptions"
        datetime starts_at
        datetime ends_at "nullable: бессрочно; позже начала"
        int new_players_days "nullable: 1..90 — только аккаунтам не старше"
        string_array platforms "пусто — все площадки"
        datetime paused_at "nullable"
        string note "nullable: для команды"
        uuid partner_id FK "nullable: код партнёра; null — подарок команды"
        uuid created_by "без FK: кто завёл"
        datetime created_at
        datetime updated_at
    }

    PARTNER {
        uuid partner_id PK
        string name "как зовёт команда"
        string contact "nullable: @имя, ссылка"
        string note "nullable: договорённости"
        uuid created_by "без FK"
        datetime created_at
        datetime updated_at
        string telegram_id "nullable, UK: по нему «Открыть кабинет» находит аккаунт партнёра"
        string status "applied|active|paused|rejected, по умолчанию active: привязывает новых игроков только active"
        string country "nullable: ISO-код двух букв, где получает выплаты"
        string payout_currency "nullable: код из ядра курсов"
        string payout_method "nullable: реквизиты словами"
        decimal share_percent "nullable, 0–100: записывается, не начисляется до модели учёта (О44)"
        string postback_url "nullable: общий адрес постбэка партнёра с макросами (T-0070); действует на ссылки партнёра без своего адреса"
        datetime postback_since "nullable: с какого времени по кликам действует адрес; CHECK: задан тогда и только тогда, когда задан адрес"
        string_array postback_events "по умолчанию registration; CHECK: только четыре известных события"
        uuid account_id FK "nullable, UK: игровой аккаунт партнёра (T-0217, Р136); пишется только из карточки, остаётся после закрытия кабинета; аккаунт удалён — пусто"
    }

    PARTNER_MATERIAL {
        uuid material_id PK
        string kind "banner|post|rules; CHECK"
        string title "до 80 знаков, не пусто"
        string text "nullable, до 2000: у post и rules обязателен, у banner — подпись; CHECK"
        string image_id FK "nullable: у banner обязателен, у текста пуст (CHECK); картинку не удалить, пока на неё ссылаются"
        uuid partner_id FK "nullable: пусто — всем партнёрам, задан — только ему; партнёра с материалами не удалить"
        int sort "порядок в кабинете, 0–9999: меньше — выше"
        uuid created_by "без FK: запись переживает аккаунт"
        datetime created_at
        datetime updated_at
        datetime archived_at "nullable: в архиве партнёру не виден, строка не удаляется"
    }

    PARTNER_BINDING {
        uuid account_id PK,FK "слот источника один: либо это, либо REFERRAL_BINDING, либо TELEGRAM_AFFILIATE_MARK"
        uuid partner_id FK "партнёра с игроками не удалить"
        uuid campaign_id FK "nullable: каким кодом"
        string link_code FK "nullable: по какой ссылке партнёра; у привязки кодом пусто"
        datetime bound_at
    }

    PROMO_CODE {
        string code PK "ключ: без регистра и разделителей, кириллица-двойник — латиницей"
        string display "как показывать: ZIMA-K7MP-3XTE"
        uuid campaign_id FK
        uuid redeemed_by "nullable, без FK: кто погасил код пачки"
        datetime redeemed_at "nullable, есть ровно у погашенного"
    }

    PROMO_REDEMPTION {
        uuid campaign_id PK,FK "кампанию с активациями не удалить"
        uuid account_id PK,FK
        string code "какой код ввёл"
        datetime redeemed_at
        datetime rewarded_at "nullable: награда ещё не легла"
        json credited "nullable: сколько легло — потолок кошелька мог срезать"
    }

    INTEGRATION_SECRET {
        string key PK "fx.coingecko-pro — ключ из каталога в коде"
        string key_id "отпечаток ключа шифрования, не сам ключ"
        bytes iv "12 байт, своё на каждую запись"
        bytes auth_tag "16 байт подписи GCM"
        bytes ciphertext "значение — только шифртекстом"
        uuid updated_by "nullable, без внешнего ключа"
        datetime updated_at
    }

    OUTBOUND_PROXY {
        uuid proxy_id PK
        string name
        string scheme "http, https или socks5"
        string host "домен или IP без схемы и порта"
        int port "1…65535"
        string username "nullable"
        bytes password_iv "nullable: 12 байт; четыре колонки пароля заполнены все или ни одна"
        bytes password_tag "nullable: 16 байт подписи GCM"
        bytes password_ct "nullable: пароль только шифртекстом"
        string password_key_id "nullable: отпечаток ключа шифрования"
        string country "ISO-код из двух заглавных букв, вводится руками"
        boolean enabled
        int priority "меньше — раньше в переборе"
        string note "nullable"
        datetime last_check_at "nullable: последняя проверка"
        boolean last_check_ok "nullable"
        string last_check_note "nullable: внешний адрес и время ответа или причина сбоя"
        uuid updated_by "без внешнего ключа"
        datetime updated_at
    }

    OUTBOUND_SERVICE_MODE {
        string service PK "из каталога OUTBOUND_SERVICES: fx.cbr, telegram.bot…"
        string mode "direct_first, proxy_only или direct_only"
        uuid updated_by "без внешнего ключа"
        datetime updated_at
    }

    PROXY_SUBSCRIPTION {
        string key PK "строчные латиница и цифры до 16 знаков (CHECK); исходная — main, новые — 12 hex; неизменен с рождения"
        string name
        bytes url_iv "12 байт: адрес подписки только шифртекстом"
        bytes url_tag "16 байт подписи GCM"
        bytes url_ct "шифртекст адреса"
        string url_key_id "отпечаток ключа шифрования"
        string url_hint "хост …abcd: сверить с кабинетом поставщика"
        boolean enabled
        string[] countries "ISO-коды стран узлов; пусто — любые"
        datetime last_refresh_at "nullable"
        boolean last_refresh_ok "nullable"
        string last_refresh_note "nullable: итог словами, без адреса"
        int provider_interval_hours "nullable: Profile-Update-Interval"
        bigint traffic_used_bytes "nullable"
        bigint traffic_total_bytes "nullable"
        datetime expires_at "nullable"
        string routing_source "nullable: none, json, header или json+header (CHECK); null — не обновлялась после T-0385"
        int routing_direct "nullable: записей мимо туннеля; null — заголовок есть, состав не разобран"
        int routing_block "nullable: записей, которые блокируются"
        string[] routing_hints "geosite:/geoip: из записей мимо туннеля, до восьми"
        uuid updated_by "без внешнего ключа"
        datetime updated_at
        datetime created_at "когда подключена: порядок карточек в панели"
    }

    PROXY_SUBSCRIPTION_NODE {
        string subscription_key PK "и FK на PROXY_SUBSCRIPTION: удаление подписки уносит узлы"
        string node_key PK "16 hex от параметров узла, название не влияет"
        int slot UK "вход Xray: порт = XRAY_SOCKS_PORT_BASE + slot; уникален на всю систему, между подписками тоже"
        string protocol "vless, vmess, trojan или shadowsocks"
        string name
        string country "nullable: из названия узла"
        string host
        string state "unknown, healthy или down (CHECK)"
        int failures
        int latency_ms "nullable"
        datetime last_probe_at "nullable"
        datetime next_probe_at
        string network "nullable: tcp, ws, grpc, httpupgrade или xhttp (CHECK); null — узел записан до T-0385"
        string security "nullable: none, tls или reality (CHECK)"
        string flow "nullable: flow VLESS"
    }

    PROXY_SUBSCRIPTION ||--o{ PROXY_SUBSCRIPTION_NODE : "узлы подписки"

    ACCOUNT_RESTRICTION {
        uuid restriction_id PK
        uuid account_id FK "удалённый аккаунт уносит свои строки"
        string kind "вид из каталога в коде: referral_rewards, promo_codes… и all — блокировка целиком"
        datetime starts_at
        datetime ends_at "nullable: бессрочно; позже начала"
        string reason "ключ шаблона причины: его текст видит игрок"
        string comment "nullable: для команды, игроку не показывается"
        boolean notify "сообщить игроку; у all — всегда"
        uuid imposed_by "nullable, без FK: кто наложил"
        datetime lifted_at "nullable: снято раньше срока или заменено новым того же вида"
        uuid lifted_by "nullable, без FK"
        string lift_comment "nullable, есть ровно у снятого"
        datetime settled_at "nullable: последствия сняты — отметка входа убрана, кеш сброшен"
    }

    TESTER_COMPENSATION {
        uuid account_id PK "и FK: удалённый аккаунт уносит свою строку"
        boolean tester "играл до вайпа: знак и бонус"
        int level "уровень аккаунта в момент снимка"
        int bonus_gems "5 за уровень, не больше 250; у не тестера 0"
        json grants "[{ purchaseId, resource, amount }] — что начислили живые невозвращённые покупки"
        int continue_stars "звёзды за второй шанс: выдача переводит их в самоцветы по курсу О43"
        datetime snapshot_at
        datetime claimed_at "nullable: окно «Спасибо за тест» выдало компенсацию"
    }

    SEASON {
        string season_key PK "дата понедельника UTC: 2026-11-02"
        datetime starts_at
        datetime ends_at
        datetime closed_at "когда закрыт; строки нет, пока сезон не закрыт"
        int players "аккаунтов в итогах хоть одной сложности"
        int rewarded "скольким назначена награда"
    }

    SEASON_RESULT {
        string season_key PK "и FK на SEASON"
        uuid account_id PK "и FK на ACCOUNT"
        enum difficulty PK "easy / normal / hard"
        float best_sec "лучшее рейтинговое время недели"
        int place "с единицы; при равном времени выше показавший раньше"
        int board_size "игроков в таблице своей доски аккаунта"
        string board "common / full: доска аккаунта на момент закрытия (T-0114), по умолчанию common"
        string division "ruby / gold / silver / bronze: по месту и размеру доски на закрытии (T-0295); null у сезонов, закрытых раньше"
    }

    SEASON_REWARD {
        string season_key PK "и FK на SEASON"
        uuid account_id PK "и FK на ACCOUNT: одна награда на пару"
        int coins
        int prestige "только записан: хранилища очков пока нет"
        enum difficulty "nullable: у награды за место"
        int place "nullable: у награды за место"
        string kind "place или threshold"
        string status "pending или claimed"
        datetime claimed_at "nullable: забрано"
    }

    OUTBOUND_CALL {
        bigint id PK
        datetime at "когда начата попытка"
        string service "из списка сервисов клиента исходящих: fx.cbr, telegram.bot…"
        string method
        string host "без порта и учётных данных"
        string path "без query, токены и ключи заменены звёздочками"
        int status "nullable: ответа не было"
        boolean ok
        int duration_ms
        string via "direct или id прокси"
        int attempt
        string error "nullable: timeout, network или aborted"
    }

    INBOUND_MINUTE {
        datetime minute PK "начало минуты, UTC"
        string method PK
        string route PK "шаблон маршрута /api/v1/runs/:runId, не адрес"
        string status_class PK "2xx, 3xx, 4xx или 5xx"
        int count
        int[] buckets "ответы по корзинам 25, 50, 100, 250, 500, 1000, 2500, 5000 мс и «дольше»"
    }

    BOT_MENTION_TASK {
        uuid account_id PK "и FK на ACCOUNT: аккаунт уносит свои строки"
        string kind PK "name или bio (CHECK)"
        datetime started_at "когда игрок начал задание: первая проверка"
        int streak "серия на последние сутки с наградой; на экране — если last_day сегодня или вчера"
        int best_streak
        int rewarded_days "всего суток с наградой"
        date last_day "nullable: последние игровые сутки по Москве с наградой"
        date checked_day "nullable: игровые сутки последней проверки с исходом; по индексу ночной проход выбирает очередь"
        datetime checked_at "nullable"
        string last_result "nullable: present, absent, hidden или unavailable (CHECK); текста имени и bio нет"
    }

    START_PARAM_KEY {
        string key PK "незнакомый ключ параметра запуска ключ-значение (Р116), до 16 знаков; значения не храним"
        int hits "сколько раз встретился"
        datetime first_at
        datetime last_at
    }

    NAME_RULE {
        uuid rule_id PK "правила фильтра имён, Р168: что убирается из ников игроков"
        enum category "profanity, brand, ads, other, allow; действие задаёт категория"
        enum kind "exact, word, regex"
        string pattern "до 100 знаков; UNIQUE вместе с category и kind"
        bool active
        string note "nullable, до 200 знаков"
        datetime created_at
        datetime updated_at
        uuid updated_by "nullable: кто менял последним, без внешнего ключа"
    }

    NAME_RULE_HIT_DAY {
        uuid rule_id PK "и FK на NAME_RULE, каскадом: удалённое правило уносит свои строки"
        date day PK "сутки UTC"
        int hits "сколько раз правило изменило результат входа игрока за сутки; CHECK не меньше нуля"
    }

    NAME_RULE_CANDIDATE {
        uuid candidate_id PK "кандидаты в правила имён, Р168, T-0341: только агрегат, без аккаунтов и ников"
        enum kind "word, pair; UNIQUE вместе с token"
        string token "слово или пара слов, до 64 знаков, в нижнем регистре"
        int players "разных игроков за 30 суток на момент последнего расчёта; не меньше 20"
        datetime first_seen_at
        datetime computed_at
        datetime dismissed_at "nullable: «Не нужно», расчёт слово не показывает и не воскрешает"
        uuid dismissed_by "nullable: кто скрыл, без внешнего ключа"
    }

    ACHIEVEMENT_RARITY {
        string task_id PK "и FK на TASK_DEF: достижение, у которого считается «есть у N%»"
        int holders "выполнили из населения"
        int population "игроки хотя бы с одним записанным забегом; одно число у всех строк прохода"
        datetime computed_at "когда пересчитано; таблица заменяется целиком одной транзакцией"
    }

    ACHIEVEMENT_FAVORITE {
        uuid account_id PK,FK "каскадом: удалённый аккаунт уносит избранное"
        int slot PK "1…3 (CHECK): порядок показа в профиле"
        string task_id FK "выполненное игроком достижение; UNIQUE вместе с account_id"
    }

    CODEX_ENTRY {
        uuid account_id PK,FK "каскадом: удалённый аккаунт уносит записи"
        string enemy_id PK "id врага из content/enemies.ts; внешнего ключа нет, список врагов — CODEX_ENEMY_IDS на сервере"
        datetime first_seen_at "время записи забега, в котором враг встретился первым; не переписывается"
    SECRET_FOUND {
        uuid account_id PK,FK "каскадом: удалённый аккаунт уносит записи"
        string kind PK "вид тайника: shrine, hoard, stone, tree, rift, wisp; внешнего ключа нет, список видов — SECRETS_CODEX_KINDS на сервере"
        datetime first_at "время записи забега, в котором вид найден первым; не переписывается"
    }

    APPEARANCE_GRANT {
        uuid account_id PK,FK "каскадом: удалённый аккаунт уносит выдачи"
        string appearance_id PK "id облика из appearance-catalog.ts; внешнего ключа нет, каталог — в коде"
        string source "как получен (T-0245, Р155): purchase — набор магазина; остальные источники приходят со своими задачами"
        uuid purchase_id FK "nullable: покупка, за которую выдан облик; у purchase обязательна (CHECK); возврат снимает облик по ней; удалить покупку нельзя (Restrict)"
        datetime granted_at
    }

    PASS_PROGRESS {
        uuid account_id PK,FK "каскадом"
        string month_key PK "ГГГГ-ММ по Москве (CHECK)"
        int points "не меньше нуля (CHECK); растёт под UPDATE … SET points = points + n"
        datetime updated_at
    }

    PASS_SEASON {
        string month_key PK "ГГГГ-ММ (CHECK); нет строки на месяц — лента по умолчанию из кода"
        jsonb tiers "ровно 30 записей { tier, free, vip } (CHECK); награда — монеты, самоцветы, осколки, буст"
        datetime published_at
    }

    PASS_CLAIM {
        uuid account_id PK,FK "каскадом"
        string month_key PK "ГГГГ-ММ"
        smallint tier PK "1…30 (CHECK)"
        string lane PK "free или vip (CHECK)"
        datetime claimed_at "ключ не даёт забрать награду дважды"
    }

    BOOST_CREDIT {
        uuid account_id PK,FK "каскадом"
        string boost_id PK "id буста из каталога бустов"
        int count "подарки, не меньше нуля (CHECK); тратит включение буста на забег (T-0312)"
    }

    PASS_CLOSE {
        string month_key PK "ГГГГ-ММ (CHECK); месяц закрыт: незабранное выдано всем (T-0312)"
        datetime closed_at "когда поставлена метка; пишется последней"
    }

    CONTENT_VERSION {
        serial version_no PK "растёт без дыр: повторный импорт того же хэша номер не тратит"
        string content_hash UK "hashSnapshot движка (8 знаков) — тот же, что игра пишет в итог забега (Р16)"
        smallint schema_version "версия формы снимка; клиент берёт последнюю, которую понимает"
        jsonb snapshot "весь контент забега; jsonb переставляет ключи, хэш считает не сервер"
        jsonb json_schema "JSON Schema снимка: ею проверяется форма правки"
        jsonb names "тексты nameKey и descriptionKey для панели"
        string source "repo или panel (CHECK)"
        uuid created_by "без FK; null — завёл выкат"
        datetime created_at
        datetime published_at "null — в игре не бывала ни у команды, ни у всех; ставит публикация из панели или подхват версии из кода при выкате (T-0306)"
        datetime released_all_at "null — у всех не бывала, её видела разве что команда; ставит публикация «Всем» и подхват указателем all; CHECK: только вместе с published_at. Откат «Всем» и запасная выдача старой схеме берут только такие версии (T-0306)"
    }

    CONTENT_DRAFT {
        uuid draft_id PK
        int base_version_no FK "RESTRICT: версию-основу не удалить, пока на ней есть черновик"
        string title "до 80 знаков"
        jsonb snapshot "копия снимка версии; правится по пути под блокировкой строки"
        uuid author "без FK"
        datetime updated_at
        datetime archived_at "архив: из списка уходит, строка остаётся"
    }

    CONTENT_CHECK {
        uuid check_id PK "он же id задания BullMQ в очереди content-check"
        uuid draft_id FK "RESTRICT"
        string snapshot_hash "sha256 канонического JSON снимка, который проверяли"
        string status "queued, done, failed, timeout (CHECK)"
        jsonb report "итог sim-worker как есть или { error }"
        datetime created_at "частичный UNIQUE (draft_id, snapshot_hash) где status не failed"
    }

    CONTENT_CURRENT {
        string audience PK "team или all (CHECK): не больше одной строки на аудиторию"
        int version_no FK "RESTRICT: версию не удалить, пока на неё указывает строка"
        uuid set_by "без FK; null — поставил выкат"
        datetime set_at
    }

    TASK_CHANNEL_WATCH {
        uuid account_id PK,FK "каскадом"
        string task_id PK,FK "задание-подписка на канал"
        date period_start PK "срок награды — как в TASK_PROGRESS"
        datetime started_at "забор награды"
        datetime watch_until "started_at + 7 суток (Р115)"
        datetime next_check_at "частичный индекс только по state = watching"
        datetime checked_at "nullable: последняя проверка с ответом площадки"
        string state "watching, kept, expired, penalized (CHECK)"
        int event_no "nullable: номер события отписки пары; только у penalized (CHECK)"
        datetime penalized_at "nullable: момент штрафа; вместе с event_no"
        json revoked "nullable: списано по ресурсам coins, gems, shards"
        boolean held_d1 "nullable: был в канале на 1-й день (Р139); null — не известно"
        boolean held_d3 "nullable: то же на 3-й день"
        boolean held_d7 "nullable: то же на 7-й день"
    }

    ACTIVITY_DAILY {
        string day PK "закрытые сутки по Москве «2026-10-01»; без внешних ключей: строка — факт истории"
        int dau "разных аккаунтов с запуском игры в этих сутках"
        int wau "то же за 7 суток, заканчивающихся ими включительно"
        int mau "то же за 30 суток"
        datetime computed_at "когда ночное задание записало строку (T-0203)"
    }

    EXTERNAL_IDENTITY {
        uuid account_id PK,FK "каскадом: аккаунт уносит свои связи"
        enum platform PK "max или vk (CHECK): у аккаунта на площадке одна связь"
        string external_user_id "UNIQUE вместе с platform: один id площадки — один аккаунт; в аналитику не пишется"
        datetime linked_at
    }

    PROXY_TRAFFIC_HOUR {
        datetime hour PK "начало часа по UTC (CHECK): корзина, в которую прибавляются байты чтения Xray"
        string subscription_key PK "ключ подписки, БЕЗ внешнего ключа: отчёт соединяется с живыми подписками"
        string node_key PK "16 hex от параметров узла"
        string node_name "название на последнем чтении: узел мог уйти из подписки"
        bigint up_bytes "отдано: от нас к узлу (uplink); не меньше 0 (CHECK)"
        bigint down_bytes "получено: от узла к нам (downlink); не меньше 0 (CHECK)"
    }

    PURCHASE_COMPENSATION {
        uuid purchase_id PK,FK "Restrict: одна компенсация на покупку — первичным ключом"
        uuid account_id "кому начислено; без внешнего ключа: запись денег переживает аккаунт"
        string resource "пока только gems (Р2)"
        int amount "сколько самоцветов решено начислить"
        int suggested "nullable: что предложила панель — по разнице видно, правили ли сумму"
        string note "причина, до 200 знаков"
        uuid actor_account_id "кто нажал; без внешнего ключа, как в журнале аудита"
        datetime created_at "когда занята покупка"
        datetime credited_at "nullable: когда легло в кошелёк; пусто — повтор доначислит ту же сумму"
    }

    CHANGE_REQUEST {
        uuid request_id PK
        string kind "sku_price, reward_setting (CHECK)"
        string target "id товара или ключ настройки, БЕЗ внешнего ключа: каталог и настройки в коде"
        jsonb before "значения правимых полей на момент заявки: цель всё ещё равна им — условие применения"
        jsonb after "что станет: только изменяемые поля"
        string reason "до 200 знаков, обязательна"
        uuid author "без FK: заявка переживает аккаунт"
        string status "pending, approved, rejected, expired, superseded (CHECK)"
        uuid decided_by "nullable, без FK: кто подтвердил, отклонил или отозвал; пусто — закрылась сама"
        datetime decided_at "nullable"
        datetime created_at "срок жизни — 72 часа от него; частичный UNIQUE (kind, target) где status = pending"
    }

    SHOP_SKU_OVERRIDE {
        string sku_id PK "товар каталога в коде, БЕЗ внешнего ключа"
        jsonb fields "правка поверх каталога: stars, baseRub, contents.gems, badge, sort"
        uuid set_by "без FK: кто подтвердил последнюю правку"
        datetime set_at
    }

    PAYMENT_RECONCILE_RUN {
        uuid run_id PK "одна сверка выписки площадки"
        string platform "площадка выписки"
        string trigger "schedule | manual"
        uuid actor_account_id "nullable: кто нажал «Сверить сейчас»; без внешнего ключа"
        datetime started_at "когда началась"
        datetime finished_at "nullable: пусто — сверка оборвалась, не дойдя до конца"
        int from_offset "позиция выписки, с которой читали"
        int to_offset "nullable: позиция, до которой дочитали; пусто у сверки с ошибкой — курсор не двигается"
        datetime covered_from "nullable: время первой прочитанной операции"
        datetime covered_to "nullable: время последней прочитанной операции"
        int scanned "прочитано операций"
        int found "новых расхождений"
        int matched "закрыто само"
        string error "nullable: ошибка площадки или базы, первые 300 знаков"
    }

    PAYMENT_DISCREPANCY {
        uuid discrepancy_id PK "одно расхождение — одна строка навсегда: уникальный ключ (platform, kind, charge_id)"
        string platform "площадка выписки"
        string kind "charged_unrecorded | recorded_missing | refund_unrecorded"
        string charge_id "идентификатор оплаты на площадке, до 256 знаков"
        uuid purchase_id "nullable: покупка по payload или по оплате; без внешнего ключа — покупки может не быть"
        uuid account_id "nullable: для показа; без внешнего ключа"
        string payer_id "nullable: игрок на площадке из выписки"
        int amount "сумма операции; у «записано, но нет» — chargedStars"
        string payload "nullable: что стояло в счёте, до 128 знаков"
        datetime occurred_at "когда случилась операция выписки или записана оплата"
        datetime detected_at "когда сверка нашла"
        uuid run_id "сверка, нашедшая расхождение; без внешнего ключа"
        datetime resolved_at "nullable: когда закрыто"
        string resolution "nullable: matched | retried | refunded | dismissed"
        uuid resolved_by "nullable: кто разобрал; без внешнего ключа"
        string note "nullable: пометка разбора, до 200 знаков"
    }

    STAKEHOLDER_SHARE {
        uuid share_id PK
        uuid account_id FK "Restrict: участник проекта; роль снимается, доля остаётся"
        date from_month "первое число месяца по UTC, с которого действует доля; CHECK: день месяца равен 1"
        int share_bp "сотые доли процента: 2550 — 25,5 %; CHECK: 0…10000; ноль — конец участия"
        string note "причина, до 500 знаков: видят владелец и финансы, участнику не отдаётся"
        uuid set_by FK "Restrict: кто назначил (владелец)"
        datetime set_at
    }

    LEDGER_ACCOUNT {
        string account_id PK "устойчивый ключ: stars.bot.hold, revenue.shop.telegram"
        enum type "asset | revenue | expense | liability | equity"
        string currency "код из справочника ядра курсов: XTR, GRAM, USDT, RUB"
        string name "подпись для панели"
        datetime created_at "порядок показа внутри типа"
        datetime archived_at "nullable: счёт скрыт, строки остаются"
        string place "nullable: группа места хранения; stars.bot у обоих состояний звёзд, у прочих мест — их id; у статей пусто (Р220)"
        int fee_percent_bp "nullable: комиссия места в сотых долях процента, 0…10000; CHECK"
        bigint fee_fixed "nullable: фикса комиссии в минимальных единицах валюты фиксы, не меньше нуля; задаётся парой с валютой; CHECK"
        string fee_fixed_currency "nullable: валюта фиксы — может отличаться от валюты места"
        string article_id FK "nullable, Restrict: статья, если счёт — статья в валюте: expense.<статья>.<валюта>, income.<статья>.<валюта>"
    }

    LEDGER_ARTICLE {
        string article_id PK "устойчивый ключ: vps, ads_taddy; из названия транслитом, занят — суффикс -2"
        enum kind "expense | income: счета типа expense и revenue"
        string name "подпись для панели"
        boolean system "служебная (комиссии, курсовая разница, налог): не архивируется"
        datetime created_at "порядок показа внутри вида"
        datetime archived_at "nullable: новых счетов по статье нет, старые остаются"
    }

    LEDGER_ENTRY {
        uuid entry_id PK
        string source_key UK "ключ идемпотентности: purchase:<id>:paid; до 128 знаков"
        datetime at "когда случилось"
        string period "ГГГГ-ММ по UTC, из at; CHECK по формату"
        string memo "до 500 знаков"
        uuid reversal_of UK,FK "nullable, Restrict: сторно — entry_id исходной; у исходной не больше одного"
        json meta "nullable: плоское примечание для разбора"
        uuid created_by "nullable: кто записал; пусто — сервер; без внешнего ключа, журнал переживает аккаунты"
        datetime created_at
    }

    LEDGER_LINE {
        uuid line_id PK
        uuid entry_id FK "Restrict"
        string account_id FK "Restrict"
        bigint amount "минимальные единицы валюты счёта, дебет плюс, кредит минус; CHECK: не ноль; (entry_id, account_id) уникальны"
    }

    LEDGER_OPERATION {
        uuid operation_id PK
        enum kind "transfer | exchange | expense | income | loan | reversal | payout"
        enum status "draft | pending | posted | rejected: pending — ждёт второго ключа владельца (T-0462), остальное проводится сразу"
        json input "поля вида без причины и ссылки: суммы десятичными строками в валюте места, дата события; читается той же схемой, что тело запроса"
        string note "причина или описание, 3…500 знаков; становится описанием проводки"
        string link "nullable: https-ссылка на подтверждение"
        string receipt_image "nullable, char(64): снимок чека — id картинки профиля finance_receipt, без FK; CHECK: 64 знака hex (T-0462)"
        decimal amount_usd "nullable, numeric(18,2): оценка размера по курсам на ввод, вверх до цента; нет курса — пусто; CHECK: не меньше нуля"
        string source_key UK "nullable: op:<id>, когда операция проведена; CHECK: у проведённой не пуст"
        uuid created_by "кто внёс; без внешнего ключа, как в журнале"
        datetime created_at
        uuid decided_by "nullable: кто подтвердил или отклонил (T-0462)"
        datetime decided_at "nullable"
        string decision_note "nullable: причина решения, до 500 знаков"
        string template_id "nullable: шаблон повторяющегося расхода, из которого создан черновик (T-0463)"
        string template_period "nullable: ГГГГ-ММ; (template_id, template_period) уникальны — на период один черновик; CHECK: только парой и в этом формате"
        string payee "nullable, varchar(96): у выплаты — кому: stakeholder:<аккаунт>, owner, tax или loan:<заём> (T-0469)"
        string payout_period "nullable, char(7): у выплаты — месяц отчёта, за который платят; индекс; CHECK: payee и payout_period только парой, месяц в формате"
        string override_reason "nullable, varchar(500): причина решения владельца — участник молчит дольше срока или оспорил отчёт; CHECK: только вместе с payee"
    }

    LEDGER_TEMPLATE {
        string template_id PK "слаг из названия: vps; занят — суффикс -2"
        string name "до 128 знаков; входит в описание черновика: «VPS за ноябрь 2026»"
        string article_id FK "Restrict: статья расхода"
        string place_account_id FK "Restrict: счёт места хранения, с которого платим"
        bigint amount "обычная сумма в минимальных единицах валюты места; CHECK: больше нуля"
        enum schedule "monthly | yearly"
        smallint month "nullable: месяц года 1…12 у yearly, у monthly пусто; CHECK"
        string note "nullable: пометка для команды, до 500 знаков"
        datetime archived_at "nullable: архивный шаблон черновиков не создаёт и не правится"
        datetime created_at
        uuid created_by "кто завёл; без внешнего ключа, как в журнале"
    }

    LEDGER_LOAN {
        uuid loan_id PK
        string lender "имя кредитора, до 128 знаков"
        string account_id FK "Restrict: счёт-обязательство loan.<кредитор>.<валюта>"
        string currency "код из справочника ядра курсов"
        bigint principal "тело займа в минимальных единицах валюты; CHECK: больше нуля"
        bigint premium "премия сверх тела; CHECK: не меньше нуля"
        int repayment_bp "доля чистой прибыли месяца на погашение, сотые доли процента; CHECK: 0…10000"
        uuid operation_id UK,FK "Restrict: операция займа"
        datetime created_at
    }

    LEDGER_PERIOD {
        string period PK "ГГГГ-ММ по UTC, char(7); CHECK: формат. Месяц без строки — «открыт»"
        enum status "open | review | closed; CHECK: у closed есть closed_at и snapshot"
        datetime review_at "nullable: когда владелец поставил на сверку"
        uuid review_by "nullable: без внешнего ключа, как в журнале"
        datetime closed_at "nullable: когда закрыт"
        uuid closed_by "nullable"
        int reopened_count "сколько раз закрытие снимали; входит в ключи close:<месяц>:r<N>:…; CHECK: не меньше нуля"
        json snapshot "nullable: ставки НПД, доли, займы, курсы по корзинам, чеки, весь водопад и рублёвые суммы; снимается вместе с закрытием"
        datetime updated_at
    }

    LEDGER_CONFIRMATION {
        string period PK "ГГГГ-ММ, char(7); CHECK: формат"
        uuid account_id PK "участник проекта; без внешнего ключа, как в журнале"
        enum status "confirmed | disputed"
        string comment "nullable, до 1000 знаков; у спора обязателен, от трёх знаков (CHECK)"
        datetime decided_at "когда решил: решение старше последнего закрытия месяца не считается"
    }

    TELEGRAM_AFFILIATE_MARK {
        uuid account_id PK,FK "каскадом: удалённый аккаунт уносит метку; слот источника один с REFERRAL_BINDING и PARTNER_BINDING"
        string start_param "параметр запуска целиком, как пришёл: _tgr_<id>; до 64 знаков"
        string ref "идентификатор внутри параметра; индекса нет — он появится вместе с отчётом по аффилиатам"
        datetime marked_at "время входа, поставившего метку"
    BOT_CARD {
        uuid id PK
        uuid account_id FK "каскадом: удалённый аккаунт уносит карточки"
        string platform "площадка карточки"
        string kind "вид: season, daily, invites; живая на вид одна — частичный уникальный индекс bot_card_live_key (account_id, kind) WHERE closed_at IS NULL"
        string chat_id "чат площадки"
        int message_id "номер сообщения в чате; по паре чат и сообщение ответчик находит карточку"
        string version "версия облика у площадки: у Telegram первые 8 hex sha256 HTML"
        string period_key "nullable: период вида (неделя сезона, сутки); смена периода — финал"
        string state "последнее отправленное состояние, JSON до 1024 байт: из него «перенесена» и финал"
        string state_hash "sha256 состояния: тот же хэш — площадку не зовут"
        datetime created_at
        datetime updated_at "последняя правка: от неё считается пауза до следующей"
        datetime closed_at "nullable: закрыта — перенесена ниже, по концу периода или сообщения больше нет"
    }
```

Что важно понимать по этой схеме:

- **Связей внешними ключами здесь нет, и это осознанно.** Телеметрия
  закрытого теста писалась до аккаунтов: событие и отчёт опознают
  **устройство** (`install_id`), а Telegram ID кладут только при проверенной
  подписи запуска. Связать историю с аккаунтом можно запросом по
  `platform_user_id`, но внешнего ключа между ними нет: событие не должно
  пропадать оттого, что аккаунт завели позже или не завели вовсе.
- **Аккаунты не связываются между платформами.** Один человек в Telegram и в
  MAX — две разные строки `ACCOUNT`, уникальность по паре
  `(platform, platform_user_id)`. Обоснование — `08-web-and-identity.md` §3.
- **Сессии игрока в Postgres не хранятся.** Токены продления живут в Redis:
  им нужен срок жизни, атомарное гашение и мгновенный отзыв, а не история
  (`34-stage3-plan.md`, WP1).
- **Роль — данные, состав роли — код.** В базе лежит только «у кого какая
  роль»; какие права даёт роль, меняется через ревью
  (`29-admin-panel.md` §3.2).
- **`RUN` — источник истины по результатам.** Лидерборд живёт в Redis
  ZSET как проекция отсюда и пересобирается одной командой
  (`pnpm --filter backend-api runs:rebuild-leaderboard`,
  `14-scalability.md` §4.3). Строка появляется на **старте** забега — сервер
  ставит своё время начала, и по нему потом проверяет, что заявленное время
  выживания вообще могло пройти (`34-stage3-plan.md`, Р5.2). Отклонённые и
  подозрительные забеги не выбрасываются: они лежат здесь с вердиктом и ждут
  разбора.
- **`ACCOUNT_PROGRESS` — уровень аккаунта, `RUN_REWARD` — награда за забег**
  (`35-stage4-plan.md`, WP4). Опыт — счётчик аккаунта, а не валюта: его не
  тратят, и журнал ему не нужен. Повтор не удваивает опыт тем же приёмом,
  что кошелёк: строка награды с первичным ключом `run_id` вставляется в одной
  транзакции с прибавкой опыта. Монеты начисляет кошелёк по своему ключу;
  `coins_credited` показывает, сколько легло после суточного потолка.
  Удвоение за рекламу (WP12) привязывает к строке сессию показа условным
  `UPDATE`: забег удваивается одной сессией, одна сессия удваивает один
  забег, повтор той же дожимает начисление ключом `run_double:<run_id>`.
- **`NOTIFICATION` — лента уведомлений игрока** (`35-stage4-plan.md`, Р51,
  §3.17, WP28): заявка и подарок друга, редкая добыча, возврат бустов,
  сообщение команды из панели. Пишут доменные модули после своего действия и
  не ждут записи, панель — ждёт, чтобы показать команде исход; ключ события
  уникален у аккаунта, поэтому повтор задания или запроса второй строки не
  заводит. Имя другого игрока — копией на момент события. Хранится 90 дней:
  чистка — пачками под распределённым локом. `bot_outcome` — чем кончился
  дубль в бота: доставлено, игрок заблокировал бота, площадка отказала;
  пишется один раз, повтор задания его не перепишет. Пусто — в бота не
  уходило: вид не дублируется, игрок выключил его или писать нельзя.
  Напоминания (T-0128) — три вида в той же таблице: `season_overtaken`
  (ключ `season_overtaken:сезон:игровой день`), `season_closing`
  (`season_closing:сезон`) и `daily_reward_ready` (`daily_reward_ready:игровой
  день`); пишет их планировщик модуля `reminders`, схема таблицы не менялась.
  Извинение за сбой оплаты и возврат звёзд (Р209, T-0436) — вид
  `purchase_support` (ключи `purchase_support:compensated:покупка` и
  `purchase_support:refunded:покупка`, поток — §4.40); в бота уходит по ключу
  игрока `bot.teamMessage`, как сообщение команды, и не считается напоминанием.
- **`DAILY_REWARD` — награда дня** (`35-stage4-plan.md`, Р45, WP13): одна
  строка на аккаунт, появляется с первым забранным днём. Прогресс не
  сбрасывается: пропуск дня его останавливает. День недели и ступень
  выводятся из `claimed_days`, а не хранятся рядом, — им нечем разойтись.
  Отметка дня — условным `UPDATE` по числу дней и суткам, монеты и осколки
  кладёт кошелёк ключом дня, поэтому под гонкой день даёт награду однажды.
- **`DAILY_DOUBLE` — удвоение награды дня за ролик** (`35-stage4-plan.md` Р155,
  T-0242): одна строка на игрока и игровые сутки — «в эти сутки награду дня уже
  удвоили»; в `DAILY_REWARD` строка одна на игрока, отдельной строки забора дня
  нет. Хозяин места `daily_double` — модуль награды дня: проверяет, что
  сегодняшняя награда забрана и не удвоена, забирает сессию показа и пишет
  строку. Ключ `(account_id, game_day)` и уникальная `session_id` дают «один раз
  в сутки» и «одна сессия — одно удвоение»; запись — `INSERT … ON CONFLICT DO
  NOTHING`, два параллельных забора дают одну строку. Монеты и осколки — столько
  же, сколько дал забор дня (`dailyReward(день, уровень)`), причина кошелька
  `daily_reward`, источник `daily:<день>:double`, ключ
  `daily:<аккаунт>:<день>:double`; повтор той же сессией дожимает начисление
  тем же ключом. Кап роликов (T-0241) считает место сам: оно наградное и не
  задание. Вайп стирает таблицу вместе с `DAILY_REWARD`.
- **`CHANGELOG_ENTRY`, `CHANGELOG_RELEASE`, `CHANGELOG_SEEN` — журнал
  обновлений** (`35-stage4-plan.md`, Р61, WP31): строка — одно изменение с
  версией, видом и площадками; черновик игрок не видит. Опубликованные строки
  сервер держит в памяти и собирает по версиям площадки игрока. Публикация
  версии заводит строку раздачи: уведомление `app_update` в ленту каждому
  игроку площадок версии, пачками по курсору — перезапуск продолжает с
  места. Публикация новых строк раздаёт заново с новым поколением, а ключ
  события в ленте не даёт второго уведомления. `CHANGELOG_SEEN` — когда игрок
  открывал журнал: знак меню считает версии, вышедшие после; нет строки —
  считается от регистрации, новичку история игры не новость.
  `CHANGELOG_SOURCE` — откуда строка пришла при выкате: из раздела «Для
  игроков» влитого PR. Ключ занимается первым и остаётся после удаления
  строки, поэтому повтор выката не задваивает строки и не возвращает
  удалённое; черновик, который правил человек (`updated_by` задан), выкат не
  трогает.
- **`WHEEL_SPIN` — крутки колеса** (`35-stage4-plan.md`, Р45, WP13): сектор
  выбирает сервер и записывает строкой до начисления, поэтому повтор после
  обрыва дожимает тот же сектор, а не бросает заново. Бесплатная крутка —
  одна в игровые сутки: её держит частичный уникальный индекс по аккаунту и
  суткам, крутки за рекламу (WP12) под него не попадают — у них свой
  уникальный ключ, сессия показа `ad_session_id`: одна сессия — одна крутка,
  а кулдаун держит забор сессии в модуле рекламы. `granted_at` — кошелёк
  начислил ключом крутки; пусто — следующая крутка дожмёт.
- **`TASK_POINTS_CLAIM` — забранные ступени очков заданий**
  (`39-retention-mechanics.md` П2, `35-stage4-plan.md` Р102, T-0105): строка
  на аккаунт, срок и порог ступени. Сами очки не хранятся: полоса дня и недели
  считается запросом по выполненным строкам `TASK_PROGRESS` и `task_def.pass_points`
  каталога сейчас, поэтому правка очков в панели пересчитывает набранное в
  сроке. Забор — начисление кошельком ключом
  `task_points:{аккаунт}:{период}:{начало срока}:{порог}:{ресурс}` с причиной
  `task_reward`, потом `INSERT … ON CONFLICT DO NOTHING` в эту таблицу; ключ
  срока не даёт забрать прошлые сутки и неделю. Вайп стирает таблицу вместе
  с заданиями.
- **`TASK_DEF`, `TASK_PROGRESS`, `TASK_RUN` — задания и достижения**
  (`35-stage4-plan.md`, Р52, WP13): каталог в базе правится из панели без
  релиза, вид цели — строкой, новый вид приходит кодом. Прогресс — строка на
  срок: сутки и неделя по Москве, у достижений — один общий день, поэтому
  сбрасывать ничего не нужно, новый срок — новая строка. Прогресс двигает
  записанный забег; `TASK_RUN` занимается в той же транзакции, и повтор
  события не удваивает прогресс. Забор — начисление кошельком ключом
  задания и срока, потом условная отметка `claimed_at`. Партнёрские цели
  забег не двигает: `params` (ссылка, площадка, у канала — канал; схема в
  коде, у остальных видов пусто, это держит `CHECK`). Подписку на канал
  читает бот площадки в момент забора, ссылку и бота засчитывает переход
  через сервер — и строка прогресса появляется сразу выполненной.
  Подписка на канал бывает ежедневной и еженедельной (Р82): срок — тот же
  `period`, каждый срок — своя строка прогресса, бот спрашивается при
  каждом заборе. У ссылки и бота повтора нет — переход не проверить.
  Ротация (`39-retention-mechanics.md` П1, Р102): у строк пула есть ступень
  `tier`, из которой чистая функция от игровых суток или недели (по
  Москве) выбирает набор — 2/2/1 дневных, 2/3/1 недельных. Набор нигде не
  хранится: он одинаков у всех игроков и реплик, забег двигает только
  выбранные, невыбранные нельзя забрать, знак меню их не считает.
- **`TASK_CHANNEL_WATCH` — перепроверка подписки после награды**
  (`35-stage4-plan.md` Р115, T-0178): строка на каждую выданную награду за
  подписку на канал (`kind = channel`) на площадке, у которой есть проверка
  участника (сейчас Telegram), ключ — как у `TASK_PROGRESS`. Ежедневная и
  еженедельная подписка (Р82) даёт по награде за срок, и у каждой своё окно в
  7 суток. Окно заводит забор награды после выдачи, и только запрос, чья
  отметка «забрано» встала первой; награды, выданные до выката, окон не имеют.
  Проход раз в 5 минут (`ChannelWatchJob`, очередь BullMQ с постоянным id)
  берёт до 200 окон с наступившим `next_check_at` — частичный индекс по
  `watching` — и по одному вопросу на пару «игрок + задание» спрашивает бота
  площадки. Нет ответа (сбой, таймаут, ошибка настройки канала) — штрафа нет:
  окно откладывается, а через сутки после конца закрывается как `expired`.
  Не состоит — событие отписки: награды всех открытых окон пары списываются
  разом (`revokeUpTo`, не больше начисленного и не больше баланса) и
  считаются одним нарушением с общим `event_no`; со второго события пары
  `partner_tasks` закрывается на 30 суток. Событие идёт под замком пары
  (`pg_try_advisory_xact_lock`, без ожидания) и кончается отметкой
  `penalized`, поэтому всё до неё идемпотентно по ключам. Те же проверки
  ставят отметки удержания (`35-stage4-plan.md` Р139, T-0223):
  `held_d1`, `held_d3`, `held_d7` — первой успешной проверкой не раньше
  чем через 1, 3 и 7 суток после награды, «в канале» — `true`. Отписка
  закрывает ещё пустые отметки `false`, поставленная не меняется никогда
  (`COALESCE` в одном `UPDATE`); нет ответа площадки — нет отметки, а
  окно, закрывшееся без ответа, оставляет пустую отметку: это «неизвестно»,
  а не «ушёл». Оплачиваемое выполнение — `paidRetention(окно, holdDays)` в
  `channel-watch-rules.ts`. Вайп стирает таблицу вместе с прогрессом
  заданий.
- **`CODEX_ENTRY` — кодекс врагов** (`39-retention-mechanics.md` К2,
  `35-stage4-plan.md` Р102, T-0127): по строке на пару «аккаунт — враг»,
  открытая запись не закрывается и не переписывается (`ON CONFLICT DO NOTHING`).
  Запись открывает слушатель записи забега (`RunsHooks`) — один раз на забег и
  только для забегов, засчитываемых заданиям; врагов он берёт из итога забега
  (`enemiesSeen` и ключи `topKills`) и фильтрует по таблице сервера. Награда — три
  достижения лестницы `codex` в `TASK_DEF` (30 / 60 / 100%): вид `codex_percent`,
  как у `friends` и `account_level`, — состояние с действием «максимум», процент
  дописывает модуль кодекса при записи и при ответе `GET /api/v1/codex`. Вайп
  стирает записи вместе с прогрессом заданий.
- **`SECRET_FOUND` — кодекс тайников** (`35-stage4-plan.md` Р153,
  `design/art/meta-v2.md` §5.3, T-0261): по строке на пару «аккаунт — вид
  тайника», найденный вид не закрывается и не переписывается (`ON CONFLICT DO
  NOTHING`). Записи открывает слушатель записи забега (`RunsHooks`) — один раз
  на забег и только для забегов, засчитываемых заданиям (читы, отклонённые
  разбором записи и пролог ничего не открывают); виды он берёт из итога забега
  (`stats.secretsFound`, со слов клиента) и фильтрует по списку сервера. Награда —
  достижение `ach_secrets_all` «Следопыт» в `TASK_DEF` (все шесть видов, знак у
  имени редкости `epic`): вид `secrets_kinds`, как у `friends` и `account_level`, —
  состояние с действием «максимум», число видов дописывает модуль кодекса при
  записи. Ответ для гайдбука — `GET /api/v1/codex/secrets`. Вайп стирает записи
  вместе с прогрессом заданий.
- **`BOT_CARD` — живые карточки бота** (`35-stage4-plan.md` Р199, WP52,
  T-0395): строка на каждую отправленную карточку, чтобы бот правил её не чаще
  лимита, закрывал по концу периода и отвечал на запросы из неё. Живая карточка
  вида у игрока одна: её держит частичный уникальный индекс `bot_card_live_key`
  по `(account_id, kind)` при `closed_at IS NULL`, а не проверка перед вставкой;
  новая отправка закрывает прежнюю в той же транзакции, и прежней уходит правка
  «перенесена ниже». Вставка, проигравшая гонку индексу, ложится сразу закрытой.
  Карточка закрывается, когда её перенесли, период кончился (финал) или
  сообщения больше нет (`gone`); закрытая правок не получает. Состояние лежит
  строкой — оно отправлено как есть, а «перенесена» и финал строятся из него, а
  не из состояния нового периода. Вайп стирает таблицу: после него состояние
  другое, и карточки в чатах отвечают «устарела».
- **`ACHIEVEMENT_RARITY`, `ACHIEVEMENT_FAVORITE` и поля достижения в
  `TASK_DEF` — достижения с престижем** (`39-retention-mechanics.md` К1,
  `35-stage4-plan.md` Р102, T-0106): определения остаются в `TASK_DEF` с
  периодом `achievement`, потому что забег, защита от повтора, забор и
  потолок кошелька уже работают на этих таблицах. Категория, лестница
  (`ladder` + `rung`: каждая ступень считает с нуля), скрытость с подсказкой и
  престиж — колонки с `CHECK`: поля есть только у достижений, ступень и
  лестница идут вместе, скрытому нужна подсказка. Виды `friends` и
  `account_level` забег не двигает: сервер читает число друзей и уровень
  аккаунта при открытии витрины и дописывает прогресс «максимум» без записи в
  `TASK_RUN`. Престиж — сумма `prestige` по выполненным (`completed_at` не
  пуст), выключенное в панели достижение считается. `ACHIEVEMENT_RARITY` —
  производная таблица: фоновая задача раз в 10 минут проверяет возраст
  `computed_at`, и если он старше периода (настройка
  `achievements.rarity-refresh-min`), под локом Redis одним запросом считает
  население (игроки хотя бы с одним записанным забегом) и держателей среди
  него, затем заменяет таблицу одной транзакцией. Процент показывается только
  от порога населения (`achievements.rarity-min-players`). Избранное —
  до трёх слотов, чужое выполненное в слот не ставится; замена идёт одной
  транзакцией под блокировкой строки аккаунта. Вайп стирает избранное
  вместе с прогрессом заданий, редкость не трогает.
- **Знаки у имени — `TASK_DEF.emblem_tier`, `ACCOUNT.shown_emblem_id`**
  (`35-stage4-plan.md` Р149, T-0235, T-0480): знак — достижение, которое носят, поэтому
  отдельного каталога нет. У 24 отобранных достижений (верхние ступени лестниц,
  скрытые, «Мастера оружия») есть редкость знака; она стоит в каталоге и не
  плавает вместе с «есть у N%». Статусные и сезонные знаки — восемь строк того же
  `TASK_DEF` с периодом `achievement`, видами `status` и `season` и такими же
  категориями (`emb_vip`, `emb_tester`, `emb_supporter`, `emb_team`,
  `emb_partner`, `emb_season_champion`, `emb_season_top10`, `emb_season_top100`): цель 1,
  награды нет, прогресса в `TASK_PROGRESS` у них не бывает, `claim` для них — 404,
  в списке заданий их нет. Заказчика (`customer`, `pay_model`, `rate`,
  `hold_days`, Р138) у знаков нет: схема строки каталога и `CHECK
  task_def_customer_kind_check` пускают его только к партнёрской цели с `params`.
  Держит ли игрок такой знак, сервер вычисляет при чтении: VIP — по самому
  позднему `VIP_PERIOD.ends_at`, «Тестер» и «Меценат» — по
  `ACCOUNT.tester_at` и `supporter_at`, «Команда» — по любой строке
  `ACCOUNT_ROLE`, кроме внешней роли `partner`, «Партнёр» — по роли `partner` и
  карточке `PARTNER` с этим `account_id` в статусе `active` (приостановили, отклонили
  или закрыли кабинет — знак уходит сам; редкость знака — отдельный тон `partner`,
  как `team` у «Команды»), сезонные — по лучшему месту в
  `SEASON_RESULT` на таблице не меньше `MIN_BOARD`; номер сезона — сколько
  закрытых `SEASON` не позже последнего, где порог взят. Истёкший VIP знака не
  держит, и снимать ничего не нужно. Выбранный знак в `shown_emblem_id`: если он
  больше не держится, показывается знак по умолчанию (Команда → Партнёр → VIP →
  Меценат → Тестер). Знак на список аккаунтов готовит `EmblemsService.of` —
  четыре запроса (аккаунт, VIP, сезоны, достижения), сколько бы строк ни было.
  Строки рейтинга, таблицы сезона и друзей берут знак не у достижений, а у общего
  порта `PublicIdentity` (`common/public-identity.ts`, T-0240): модуль достижений
  подключает `EmblemsService.of` при старте, список спрашивает порт одним вызовом
  на всю таблицу, а сбой или таймаут в секунду дают пустую карту — строки идут без
  `emblem`, поля `tester` и `supporter` остаются для старого клиента.
  «Есть у N%» у статусных и сезонных знаков считает тот же проход редкости теми
  же правилами в той же транзакции. Вайп колонку не трогает, но выбранное
  перестаёт действовать само: прогресса, который его держал, уже нет.
- **Облики героя — `ACCOUNT.appearance_id`, `ACCOUNT.avatar_photo`, `APPEARANCE_GRANT`**
  (`35-stage4-plan.md` Р150, Р155, T-0237, T-0245): каталог из одиннадцати обликов лежит в коде
  (`appearance/appearance-catalog.ts`), а не в базе, — облик это ещё и кадры атласа, и
  рисунок приходит релизом. Владение в основном не хранится, а вычисляется при чтении по состоянию
  аккаунта: уровень (`ACCOUNT_PROGRESS.level`), VIP (самый поздний `VIP_PERIOD.ends_at`),
  выполненное достижение «Гроза элит» (`TASK_PROGRESS`), забранная верхняя ступень очков недели
  (`TASK_POINTS_CLAIM`, период `weekly`), лучшее место в сезоне (`SEASON_RESULT` на таблице не
  меньше `MIN_BOARD`; VIP и место читаются методами репозитория знаков, T-0235). Хранится то, что
  состоянием не вычислить, — облик, выданный разово: окрас «Хранитель · рассвет» из «Набора
  хранителя» (`shop/keeper-set.ts`) — строка `APPEARANCE_GRANT` с ключом (аккаунт, облик) и
  ссылкой на покупку; выдача идемпотентна (`ON CONFLICT DO NOTHING`), внешний возврат звёзд
  удаляет строку по покупке. Вайп `APPEARANCE_GRANT` не стирает: окрас куплен за звёзды, как и
  журнал покупок. Выбранный облик в `appearance_id`: если им больше не владеют (истёк VIP,
  возвращён набор), в ответах действует `keeper`, а выбор хранится и возвращается вместе с
  владением. `avatar_photo` — выбор «голова облика или фото» в кружке аватара. Облик на список
  аккаунтов готовит `AppearanceService.of` — шесть запросов (аккаунт с уровнем, достижения,
  ступень недели, выдачи, VIP, сезоны), сколько бы строк ни было; строки рейтинга,
  таблицы сезона и друзей берут его у общего порта `PublicIdentity` вторым источником
  (`appearance`) рядом со знаком, сбой одного источника не стирает метки другого. Вайп колонки не
  трогает: прогресса, который держал облик, уже нет, а выбор перестаёт действовать сам.
- **Публичный id и карточка игрока — `ACCOUNT.public_id`**
  (`35-stage4-plan.md` Р47, Р48, T-0247): внутренний `account_id` в публичные ответы не
  попадает — игрока называет `public_id`, двенадцать строчных шестнадцатеричных знаков из 48
  случайных бит, не счётчик и не кусок uuid. Новому аккаунту его ставит репозиторий аккаунтов
  при создании (занятый — новая попытка, до трёх), запасное значение — в самой базе, чтобы
  вставка мимо репозитория не осталась без id; существующим миграция посчитала его построчно.
  Строки рейтинга, таблицы сезона и друзей получают его у общего порта `PublicIdentity` третьим
  источником (`publicId`, один запрос на таблицу), как знак и облик. Модуль `players` по нему
  отдаёт карточку `GET /players/:publicId`: облик и знаки, уровень, мощь, место в сезоне,
  числа забегов, витрина, отношение смотрящего и VIP. Сам таблиц не имеет — каждый блок читает
  модуль-хозяин, одним вызовом, параллельно, с таймаутом; сбой знаков, витрины, места в сезоне
  и VIP не роняет карточку. Числа читаются по доске смотрящего (Р104): игрок отдельной доски
  для читающего общую — 404 `player_not_found`, как несуществующий и заблокированный. Заявка в
  друзья принимает `{ publicId }` наравне с `{ accountId }`.
- **«Набор хранителя» — `PURCHASE.sku = 'keeper_set'`, `APPEARANCE_GRANT`**
  (`35-stage4-plan.md` Р155, T-0245): позиция каталога магазина — 330 самоцветов и окрас
  «Хранитель · рассвет» за 250 звёзд, разовая. Окна в базе нет: сервер считает его при чтении —
  48 часов от самого раннего честного забега с победой над стражем Рубежа (`RUN.finished_at`,
  `rubezh_reached`, `rubezh_cleared_sec`, вердикт `ok`, без читов и без аннулированных разбором,
  один запрос по индексу забегов аккаунта). Вне окна позиции нет ни в витрине, ни в заказе
  (404 `shop_sku_not_found`); счёт, выставленный внутри окна и оплаченный позже, выдаётся.
  Выдача — самоцветы ключом покупки и строка `APPEARANCE_GRANT`; повтор задания ничего не
  удваивает, а покупка помечается выданной только после обоих шагов.
- **`PASS_PROGRESS`, `PASS_SEASON`, `PASS_CLAIM`, `BOOST_CREDIT`, `PASS_CLOSE` — батл-пасс**
  (`35-stage4-plan.md` Р46, §3.15, T-0311): месяц — календарный по Москве
  (UTC+3 без летнего времени), ключ `ГГГГ-ММ`; граница — 1-е число 00:00 МСК.
  Очки пасса — забор задания с `task_def.pass_points > 0` прибавляет их
  `PASS_PROGRESS` текущего месяца одной командой `points = points + n`, и
  только тому запросу, чья отметка «забрано» встала первой. Ступень не
  хранится: `floor(points / pass.points-per-tier)`, не больше 30. Ленты
  месяца — `PASS_SEASON.tiers` (30 записей `{ tier, free, vip }`), нет строки —
  лента по умолчанию из `battle-pass/pass-defaults.ts`; порченая лента
  заменяется умолчанием, ошибка идёт в лог. Забор награды — начисление
  кошельком по ключу `pass:{месяц}:{ступень}:{лента}:{аккаунт}:{ресурс}` с
  причиной `pass_reward`, затем одна транзакция: `INSERT … ON CONFLICT DO
  NOTHING` в `PASS_CLAIM` и, если награда с бустом, `BOOST_CREDIT` `+count`.
  Упавший между кошельком и журналом забор повторяется без второго
  начисления; проигравший гонку журнала получает `409`. VIP-лента
  проверяется по VIP в момент забора, поэтому купленный посреди месяца VIP
  открывает и пройденные ступени. Вайп стирает очки, журнал и подарки, ленты
  месяца остаются.

  **Закрытие месяца** (`PASS_CLOSE`, T-0312). Задание раз в минуту
  (`pass-close.job.ts`) смотрит прошедшие месяцы окна догона (три последних) и
  закрывает те, у которых метки нет, начиная с самого старого; после границы
  месяца ждёт десять секунд, чтобы запрос игрока, начатый в последнюю секунду,
  успел прибавить очки. Под замком Redis (`battle-pass:close:lock`, продлевается,
  потерянный останавливает проход) игроки месяца с хотя бы одной ступенью идут
  пачками по 500, ключом `account_id`. Каждому выдаётся всё, чего нет в
  журнале `PASS_CLAIM`: бесплатная лента по достигнутую ступень, а VIP-лента —
  тем, у кого период `VIP_PERIOD` пересёк месяц хоть на мгновение. Выдача — тот же путь,
  что у ручного забора: кошелёк по тем же ключам, затем одна транзакция «журнал +
  подарок-буст», поэтому награда, которую игрок забрал в последнюю секунду, второй раз
  не ляжет. Сбой пачки повторяется только для упавших игроков; кто так и не получил —
  оставляет месяц без метки, остальные уже оплачены, и следующий проход догоняет
  одного. Метка `PASS_CLOSE` пишется последней. Уведомление `pass_closed`
  (`NOTIFICATION`, ключ события `pass_closed:ГГГГ-ММ`) — одно на игрока с числом
  наград, выданных закрытием: это строки `PASS_CLAIM`, записанные не раньше конца месяца.
  В бота оно дублируется по ключу игрока `bot.teamMessage`, как сообщение команды (без
  потолка, не напоминание), в ленте игры — строкой «Пасс октября закрыт: 5 наград
  зачислено на счёт.» без перехода: экран пасса появится в T-0314.

  **Подарки при включении буста** (T-0312): `BOOST_CREDIT` тратится в той же
  транзакции, что строка `RUN_BOOST` и списание остального набора. Подарок берётся
  условным `UPDATE … WHERE count > 0`, поэтому два забега разом за последний подарок
  расходятся: второй платит. Чем оплачен буст, записано в `RUN_BOOST.cost.paid_with`;
  возврат несостоявшемуся забегу возвращает подарок подарком, а деньги деньгами.
- **`CONTENT_VERSION`, `CONTENT_DRAFT`, `CONTENT_CHECK` — контент игры на
  сервере** (`35-stage4-plan.md` Р16, Р160, `19-content-admin.md` §3, T-0303):
  версия — неизменяемый снимок со схемой и именами. Версию «из кода» заводит
  выкат командой `content:import` из выгрузки `content:export`; хэш в выгрузке
  считает движок (в него входят рубеж и пролог, которых в снимке нет), сервер
  ждёт готовый. Черновик — копия снимка версии: правка по пути
  (`enemies[id=swarm_rat].hp`) идёт под блокировкой строки, форма значения
  проверяется JSON Schema той же версии, не та форма — 422 и черновик не
  меняется. Проверка — задание очереди `content-check` с черновиком и базой;
  отчёт воркера читается при опросе `GET /checks/:id`, повтор того же снимка
  отдаёт прошлый отчёт (`snapshot_hash` — sha256 канонического JSON: порядок
  ключей jsonb его не меняет). Вайп таблицы не трогает: это правила игры.
- **`CONTENT_CURRENT` — какая версия контента в игре** (`19-content-admin.md` §3,
  T-0306): не больше одной строки на аудиторию, `team` (аккаунты с ролью) и `all`.
  Нет строки `team` — команда играет версией «всем»; нет строки `all` —
  ничего не публиковалось. Публикация и откат меняют номер версии в строке, версию
  с указателем из базы не удалить. Хэш версии из панели — sha256 канонического JSON
  снимка (хэш движка сервер посчитать не может). Поток — §4.44.
- **`MEDIA_IMAGE` — картинки из панели** (`35-stage4-plan.md`, О42, Р82):
  в базе до CDN. id — хэш содержимого, строка не меняется никогда, поэтому
  адрес `/api/v1/media/<id>.webp` кешируется навсегда и при переезде на CDN
  останется тем же. Формат, размер и стороны держат `CHECK` и
  `media/image-rules.ts`; на картинку ссылаются `TASK_DEF.image_id` и
  `HOME_SLIDE.image_id` и `PARTNER_MATERIAL.image_id` (`RESTRICT`: пока
  задание, слайд или материал её показывает, удалить нельзя). Картинка закрытого профиля (снимок чека `finance_receipt`,
  T-0462) хранит `view_permission`: в панели её показывают только с этим
  правом, игроку по `/api/v1/media` она не отдаётся вовсе.
- **`HOME_SLIDE` — слайды команды на главной** (`35-stage4-plan.md` WP42,
  часть 2): анонс от команды в карусели — кому (`audience` по регистрации
  аккаунта, первой настоящей оплате из `ACCOUNT_FUNNEL` и VIP), где
  (`platforms`) и на какой срок. Цель — экран игры или ссылка https, ровно
  одно из двух держит `CHECK`. Идущих — единицы, главная читает их по
  индексу `ends_at` и держит в памяти полминуты. Порядок: закреплённые
  первыми, внутри группы — по `position` (его переписывает только запрос
  порядка из панели, новый слайд встаёт в конец группы). Снятый слайд
  остаётся строкой с `archived_at`: история — в разделе панели и в аудите.
- **`TASK_PARTICIPANT` — лимит выполнений партнёрской цели**
  (`35-stage4-plan.md`, Р82, WP13, часть 7): строка на игрока и цель, а не
  на срок — место занимает первое выполнение, повтор подписки места не
  тратит. Счётчик `TASK_DEF.completions` растёт условным `UPDATE` под
  блокировкой строки цели: мест нет и мягкий час игрока истёк — 0 строк, и
  выполнение не записывается; поэтому одновременный забор не превышает
  лимит. Мягкий час идёт от `opened_at` — перехода к каналу, пока места
  были; переход после исчерпания его не продлевает. Строки — у каждой
  партнёрской цели, с лимитом и без: счётчик показывает панель
  («Выполнили»), и лимит, заданный позже, считает от него, а не с нуля.
  Лимит у цели забега запрещает `CHECK`. Удалённый игрок уносит свою
  строку, а его выполнение в счётчике остаётся — награда выдана.
- **`TEST_NOTICE` — предупреждение об открытом тесте** (`35-stage4-plan.md`,
  Р59, WP33): строка на аккаунт, а не на устройство. Версия текста только
  растёт — новый текст показывается заново тем, кто принимал прежний; первое
  принятие не переписывается: по нему проверяется, что игрок видел
  предупреждение до первой покупки. Видно в карточке игрока в панели.
- **`AD_NETWORK`, `AD_BLOCK`, `AD_SESSION` — реклама** (`35-stage4-plan.md`,
  §3.7, WP12). Сеть и её блоки мест — данными: площадки и устройства блока
  списками, без ветвлений в коде. Что сеть умеет и что ей нужно — профиль в
  коде (`ads/ad-networks.ts`): публичные ключи сети лежат в `keys`, блок
  встаёт только в место формата сети и с идентификатором её вида, а у
  форматов, которые показываются по ключам сети, блока в кабинете нет —
  `external_id` пуст. Секреты подтверждений сети в базу не пишутся (Р53). Блок
  не удаляют — на него ссылаются сессии показа: ненужный убирают «В архив»
  (`archived_at`, Р200), он выключается, сеть и место остаются, а показы и
  воронка считаются как прежде. Сессия показа — воронка с меткой каждого
  шага; выполненной её делает досмотр от клиента только там, где успех —
  показ, клик и целевое действие подтверждает сервер. Выбор сети и кулдаун
  места считаются по сессиям игрока в месте с начала вчерашних суток —
  одним запросом по индексу, без счётчиков рядом. Награду выдаёт хозяин
  места, забирая сессию: забор мест игрока идёт под транзакционной
  блокировкой на аккаунт и место, поэтому ни одна сессия, ни две разом не
  дают второй награды в кулдаун. Забор без выполнения база не примет.
  Креатив сети с API (Taddy, Р78) рисует наш блок: сессия помнит его
  `creative_id` и срок досмотра `view_sec` — раньше срока от выдачи
  досмотр не засчитывается, а показ сеть узнаёт однажды. Сеть с API, не
  давшая креатива, остаётся в истории сессией `failed` — и уходит на паузу
  места, как отказавшая на клиенте.
  Сессия без блока — пропуск рекламы (VIP, §3.6): выдана сразу выполненной,
  с именем пропуска вместо сети, и забирается хозяином места как обычная, в
  тот же кулдаун; иначе как выполненный досмотр база её не примет.
- **`NETWORK_TASK` — задания рекламных сетей** (`35-stage4-plan.md` WP13,
  часть 6, Р80): строка на сеть — сколько её заданий игрок получит за
  игровые сутки, пауза после выполненного и награда. Сами задания приходят
  от сети, выполнение — сессией места `task`: открытая сессия сети у игрока
  одна, новую заводит модуль заданий по истории места под той же
  блокировкой, что забор, и выполненной её делает только подтверждение сети
  (адрес награды AdsGram, проверка Taddy `exchange/check`). Потолок и пауза
  считаются по `completed_at` сессий места с начала вчерашних суток —
  счётчиков рядом нет. VIP задания не пропускает: пропуск заменяет ролик, а
  не подписку. Задание ленты Taddy — `creative_id` сессии: игрок выполняет
  его однажды — выбор обходит выполненные, а частичный уникальный индекс
  `(account_id, network_key, creative_id)` выполненных сессий места не даст
  записать второе выполнение в обход.
- **`RUN_AD_CONTINUE` — второй шанс за рекламу** (`35-stage4-plan.md` WP11,
  Р4): вторая книга продолжений забега рядом с `PURCHASE`. Хозяин места
  `second_chance` — модуль забегов: забирает сессию показа и записывает
  продолжение. Ключ `(run_id, continue_no)` и уникальная `session_id` не
  дают выдать одно продолжение дважды и потратить одну сессию на два.
  Итог забега сверяется с обеими книгами, а счёт за продолжение, уже взятое
  за рекламу, предварительная проверка оплаты не пропускает. Суточный
  потолок — счёт строк игрока с полуночи по Москве по индексу
  `(account_id, granted_at)`, порознь для рекламы (`network_key` — сеть) и
  VIP (`network_key = 'vip'`, Р162); счёт и запись — под одной блокировкой на
  аккаунт, поэтому два параллельных забора потолок не пробивают.
- **`RUN_AD_REROLL` — переброс карточек за рекламу** (`35-stage4-plan.md`
  Р133, T-0199): книга показов места `card_reroll`, по образцу
  `RUN_AD_CONTINUE`. Хозяин места — модуль забегов: забирает сессию показа и
  записывает переброс. Первичный ключ — `run_id`: рекламный переброс один на
  забег, вторая сессия на тот же забег не записывается; уникальная `session_id`
  не даёт потратить одну сессию на два забега. Запись — `INSERT … ON CONFLICT DO
  NOTHING`, два параллельных забора дают одну строку. Итог забега с заявленным
  `adRerolls: 1` без строки отклоняется (`unpaid_ad_reroll`). Суточного потолка нет
  — награда не валюта. Вайп стирает таблицу своим шагом до забега.
- **`RUN_AD_CHEST` — второй сундук клада за рекламу** (`35-stage4-plan.md`
  Р162, T-0327): книга показов места `clad_chest`, по образцу
  `RUN_AD_REROLL`. Хозяин места — модуль забегов: забирает сессию показа и
  записывает сундук. Первичный ключ — `run_id`: второй сундук один на забег,
  вторая сессия на тот же забег не записывается; уникальная `session_id` не
  даёт потратить одну сессию на два забега. Запись — `INSERT … ON CONFLICT DO
  NOTHING`, два параллельных забора дают одну строку. Был ли в забеге клад,
  сервер не знает: за показ он ручается, а клад проверит повтор забега.
  Итог забега с заявленным `adChests: 1` без строки отклоняется
  (`unpaid_ad_chest`). Показ входит в общий дневной кап роликов (Р155), у VIP —
  пропуск без ролика. Вайп стирает таблицу своим шагом до забега.
- **`RUN_GEM_CONTINUE` — второй шанс за самоцветы** (`35-stage4-plan.md` Р162,
  T-0324): третья книга продолжений забега рядом с `PURCHASE` (звёзды) и
  `RUN_AD_CONTINUE` (реклама). Цена в самоцветах — цена в звёздах от начатых
  минут по курсу 6 к 5 (`payments/continue-price.ts`). Покупка — одна
  транзакция: строка книги и списание самоцветов в `WALLET_ENTRY` (причина
  `continue`, ключ `continue:<run_id>:<continue_no>:gems`); не хватило
  самоцветов — откатывается и строка. Ключ `(run_id, continue_no)` не даёт
  купить одно продолжение дважды, а повтор запроса возвращает прежний ответ без
  второго списания. Один номер двумя способами не берётся: покупка и выдача
  рекламного продолжения берут одну блокировку на аккаунт и смотрят в таблицу
  друг друга внутри транзакции, а проверка перед оплатой звёздами
  (`checkout`) видит номер, взятый самоцветами, так же, как взятый рекламой.
  Суточного потолка у покупки нет — только число
  продолжений за забег. Вайп стирает забеги, строки уходят каскадом
  (`WIPE_PLAN` — «оставляем», своего шага стирания нет).
- **`TESTER_COMPENSATION` — снимок перед вайпом** (`35-stage4-plan.md` Р87,
  T-0040). Вайп стирает кошелёк, журнал покупок в нём и уровень, поэтому «кому
  что вернуть» записывается заранее — в той же транзакции, что вайп. Таблица
  в плане вайпа остаётся. Строка есть только у того, кому есть что выдать:
  тестер, или у него есть невозвращённая покупка, или звёзды за второй шанс.
  Знак `ACCOUNT.tester_at` ставится снимком, а не при выдаче, и не
  перезаписывается. Звёзды за второй шанс хранятся звёздами: курс в самоцветы
  (О43) применяет выдача. Выдача (T-0042) сначала начисляет по ключам, потом
  ставит `claimed_at` условным `UPDATE` — повтор безопасен.
- **`SEASON`, `SEASON_RESULT`, `SEASON_REWARD` — недельный сезон рейтинга**
  (`39-retention-mechanics.md` Р1, `tasks/T-0110`, поток закрытия — §4.27).
  Таблицы появляются закрытием: строка `SEASON` вставляется в транзакции
  первой, и её первичный ключ делает закрытие идемпотентным при любом числе
  реплик. Незакрытых сезонов в таблице нет — идущую неделю показывает живая
  таблица в Redis (`seasons:<сезон>:<сложность>` — общая — и
  `seasons:<сезон>:full:<сложность>` — полная, проекции `run`; сезон по очкам —
  те же ключи с `pts:` перед ключом сезона, `tasks/T-0294`). Итог
  считается из `run` (`ranked`, `finished_at` в окне недели; в сезоне по очкам —
  по `points`, в сезоне по времени — по `survival_sec`, в `best_sec` лежит то
  число, что ранжировало сезон), а не из Redis,
  поэтому снятие забега модератором до закрытия учтено само. Награда одна на
  пару (сезон, аккаунт) и ждёт «Забрать». Таблиц две на сложность (Р104,
  `tasks/T-0114`): аккаунт со скрытым ограничением «Отдельная доска» на момент
  закрытия ранжируется в полной среди всех, остальные — в общей без таких
  аккаунтов; `season_result.board` и `board_size` — своей доски, награды те же и
  только внутриигровые (монеты и престиж). Дивизион (`season_result.division`,
  `tasks/T-0295`, Р152) пишется при закрытии тем же проходом по месту и размеру
  доски (рубин — первый процент, золото — 10 %, серебро — 35 %, остальные —
  бронза) и наград не меняет; у сезонов, закрытых до задачи, он `null`. Монеты кладёт кошелёк ключом
  `season:<сезон>:<аккаунт>` с причиной `season_reward`, потом `status`
  становится `claimed` условным `UPDATE`. Проверки вида, статуса и места —
  `CHECK` в миграции. Всё уходит вместе с аккаунтом; план вайпа оставляет
  таблицы (`wipe-plan.ts`, решение тимлидов — открытый вопрос `T-0110`).
- **`BOT_MENTION_TASK` — задания «юзернейм бота»** (`35-stage4-plan.md` Р110,
  `tasks/T-0162`, поток — §4.32). Строка на аккаунт и вид (имя или bio) —
  «задание начато»; заводит её первая проверка игрока, просмотр экрана — нет.
  Серию, число награждённых суток и отметку проверки меняет один `UPDATE`
  (`rewardDay`) с условием `last_day < сутки`: две одновременные проверки или
  повтор тех же суток дают один рост серии, а награда задним числом не
  проходит. Отметка «убрал» (`markChecked`) награждённые сутки не перекрывает
  и по суткам не идёт назад. Индекс по `checked_day` нужен ночному проходу:
  «кого пора проверять» — строки, чьи сутки проверки не сегодняшние. Игровые
  сутки (граница — полночь по Москве) считает код (`gameDayOf`), в базе —
  `date`. Текст имени и bio не хранится нигде: порт отдаёт только итог. План
  вайпа таблицу стирает (`wipe-plan.ts`): серия и награждённые сутки — прогресс
  того же рода, что награда дня, а кошелёк после вайпа обнулён.
- **`EXTERNAL_IDENTITY` — связь с аккаунтом MAX или VK** (`35-stage4-plan.md`
  Р188, `tasks/T-0377`, поток — §4.36). Нужна одному: проверить подписку на
  канал другой площадки, зная, кто игрок там; входу она не служит. Связь
  постоянная: пара «площадка + id» принадлежит одному аккаунту (уникальный
  индекс), у аккаунта на площадке одна связь (первичный ключ), строку не
  меняют и не освобождают — перепривязка только через поддержку. Запись — один
  `INSERT … ON CONFLICT DO NOTHING`: два бота разом с одним id не создадут две
  связи, а кто владеет парой, читается уже после вставки (`linked`, `already`,
  `taken`). Площадку держит `CHECK` (`max` или `vk`). Игровой аккаунт
  Telegram остаётся в `ACCOUNT`; вход по аккаунту MAX или VK таблица не
  создаёт. План вайпа таблицу оставляет (`wipe-plan.ts`): связь постоянна, как
  привязки приглашения и источника.
- **`VIP_SUBSCRIPTION`, `VIP_PERIOD`, `VIP_DAILY` — VIP** (`35-stage4-plan.md`,
  §3.6, Р20, Р44, WP10). Срок VIP — не поле, а журнал периодов: каждая
  оплата — ровно один период, начатый с конца прежнего, и конец VIP — самый
  поздний конец. Повтор выдачи ничего не продлевает дважды, выдачи разом
  идут под транзакционной блокировкой на аккаунт и не начинаются от одного
  конца. Подписка — одна на счёт площадки: её id — первая покупка, по
  которой площадка списывает периоды и отменяет продление. Отменённое
  продление — за тем, кто отменил первым: вернуть отменённое нами можем мы,
  отменённое игроком — только он на площадке. Самоцветы дня — строка на
  аккаунт с последними сутками забора, сутки сдвигаются только вперёд.
- **`SHOWCASE_OFFER` — витрина снаряжения** (`35-stage4-plan.md`, §3.6, Р11,
  WP10): предложение на игровые сутки выставляется при первом открытии и
  хранится с бросками — купленное совпадает с показанным, даже если правила
  бросков поменяются посреди суток. Выставляется целиком под блокировкой на
  аккаунт: два первых открытия разом не смешают два броска. Покупка —
  предмет и списание самоцветов одной транзакцией модуля предметов, ключом
  предложения, отметка `sold_at` — после: повтор найдёт купленное и не
  спишет второй раз.
- **`SHOP_PROMO` — акции магазина** (`35-stage4-plan.md`, WP10, часть 8):
  скидка от цены каталога на срок. Связей нет: товар — каталог в коде, кто
  завёл и снял — без внешнего ключа, запись переживает аккаунт. Строки не
  удаляются: по ним видно, когда и по какой цене продавали. Пределы скидки
  и порядок срока держит и база; пересечение и отдых между акциями товара —
  сервис, проверкой и вставкой под блокировкой товара.
- **`CHANGE_REQUEST`, `SHOP_SKU_OVERRIDE` — цены с подтверждением второго
  участника** (`19-content-admin.md` §6, T-0309): цена товара — каталог в коде,
  панель кладёт правку поверх него, но только заявкой. Заявка — «было → стало» с
  причиной; подтверждает другой человек с правом `sku.price.edit`, и в одной
  транзакции под блокировкой цели правка попадает в `SHOP_SKU_OVERRIDE`, если
  цель всё ещё равна `before`. Живая заявка на цель одна — частичный уникальный
  индекс: новая гасит прежнюю (`superseded`), через 72 часа заявка `expired`.
  Связей нет: товар — каталог в коде, люди — без внешнего ключа. Строки заявок не
  удаляются: по ним видно, кто и почему менял цену; вайп их не трогает. Покупка,
  начатая до правки, оплачивается по цене счёта (`purchase.price_stars`), а не по
  новой. Поток — §4.41.
- **`PROMO_*` — промокоды** (`35-stage4-plan.md`, WP41, Р74): кампания —
  то, что заводит команда; код — то, что вводит игрок; активация — один
  игрок в одной кампании, первичным ключом, поэтому второй код той же пачки
  тому же игроку ничего не даст. Ключ кода не зависит от регистра,
  разделителей и раскладки — его считает сервер, а показывается `display`.
  Активация — одна транзакция: запись, занятие кода пачки и счётчик под
  лимитом. Награда ложится после и отмечается `rewarded_at`: упавшая
  доначисляется повторным вводом теми же ключами кошелька. Кампания с
  активациями не удаляется — по ней выданы награды, это держит и внешний
  ключ; код занятой кампании не переиспользуется.
- **`PARTNER`, `PARTNER_BINDING` — партнёры и приведённые ими игроки**
  (`35-stage4-plan.md`, WP41, часть 2): код партнёра (`PROMO_CAMPAIGN.partner_id`)
  при активации привязывает новичка к партнёру — в той же транзакции, что
  и активация. Слот источника у игрока один на три таблицы трёх модулей:
  `REFERRAL_BINDING`, `PARTNER_BINDING` или `TELEGRAM_AFFILIATE_MARK`, кто
  первый (`23-referral-and-partner-program.md` §5). Внешним ключом это не
  выразить, поэтому записи идут под одной блокировкой аккаунта
  (`attribution/source-slot.ts`). Выплат партнёрам нет — они после лонча
  (§1.3). Ссылка партнёра (`LINK.partner_id`, T-0067) привязывает так же,
  но по первому входу: сессия вида `click` или `link` после записи зовёт
  привязку, та берёт тот же слот источника и пишет `PARTNER_BINDING` с
  `link_code`. Партнёр — игрок: `PARTNER.account_id` связывает карточку с
  аккаунтом (кнопка «Открыть кабинет» выдаёт ему роль `partner`, T-0217), и
  привязать самого себя он не может ни ссылкой, ни кодом; связь остаётся и
  после закрытия кабинета.
- **`TELEGRAM_AFFILIATE_MARK` — метка партнёрки Telegram**
  (`35-stage4-plan.md` Р97, WP49, T-0072): игрок пришёл по ссылке программы
  бота (`_tgr_<id>`). Одна строка на аккаунт, навсегда, отдельной таблицей, а не
  колонкой в горячем `ACCOUNT` (так же устроены `REFERRAL_BINDING` и
  `PARTNER_BINDING`). Метку ставит слушатель входа после ответа игроку: при
  запуске на Telegram и свободном слоте источника, в транзакции под той же
  блокировкой аккаунта, что у реферала и партнёра; занятый слот метку не
  пускает, поставленная метка не пускает ни реферала, ни партнёра. Ничего игроку
  не выдаёт. Вайп таблицу не стирает.
- **`PARTNER_MATERIAL` — материалы для партнёров** (`35-stage4-plan.md` Р136,
  T-0221): баннеры (`banner`, картинка профиля `partner_material` модуля
  картинок), тексты постов (`post`) и правила программы (`rules`), которые
  выкладывает команда. Общий материал — `partner_id` пуст, адресный — задан.
  Форму держит `CHECK`: баннеру нужна картинка, посту и правилам — непустой
  текст, и картинки у текста нет. Архивная строка (`archived_at`) партнёру не
  видна, но остаётся — из архива её возвращают. Кабинет читает общие и свои
  неархивные по `sort` (индекс `partner_id, archived_at`); вайп игры строки не
  трогает — это не игровой прогресс.
- **`ACCOUNT_SETTINGS` — настройки для всех устройств игрока**
  (`35-stage4-plan.md`, Р56, WP29): участие в помощи в тестировании,
  усвоенные подсказки, отображение боя. У каждого ключа — значение и когда
  его выбрали, по часам сервера: устройство присылает возраст выбора, а не
  своё время, поэтому часы телефона, ушедшие вперёд или назад, ничего не
  решают. Слияние ключ за ключом, побеждает выбранное позже; значение,
  сохранённое до настроек аккаунта, приходит засевом с отметкой 1 и
  занимает только пустой ключ; усвоенные подсказки складываются, сбрасывает
  их только пустой список. Запись — под блокировкой строки: два устройства
  одновременно не затирают друг друга. Графика, громкость и вибрация сюда
  не попадают — они у устройства.
- **`FX_*` — курсы валют** (`35-stage4-plan.md`, §3.12, WP9). Таблицы не
  связаны с аккаунтами и друг с другом ключами: курс — факт о мире, а не об
  игроке. Коды валют — строкой, а не перечислением базы: перечень живёт в
  ядре `packages/fx`, и новая валюта не требует миграции. Котировка — одна
  на источник и валюту, текущий курс — один на валюту, история и заданные
  курсы — только добавлением, снимок неизменяем. `FX_SOURCE_LIMIT` — месячный
  лимит источника, заданный в панели (Р89): строки нет — действует тариф из
  кода (`packages/fx/src/sources/*`), «без лимита» — строка с `null`.
- **`WALLET_ENTRY` — журнал кошелька, `WALLET_BALANCE` — его проекция**
  (`35-stage4-plan.md`, WP3). Любая ценность игрока — строка журнала с
  уникальным ключом идемпотентности; баланс меняется в той же транзакции и
  только если строка вставилась, поэтому повтор ничего не удваивает, а сумма
  журнала обязана совпасть с балансом — это проверяет
  `pnpm --filter backend-api wallet:reconcile`. `WALLET_DAILY` — сколько
  источник уже дал за игровые сутки: строка блокируется на время начисления,
  и параллельные начисления не пробивают потолок. Журнал пока не
  партиционирован — почему, в WP3 плана этапа.
- **`ITEM` — инвентарь, `ITEM_EVENT` — его журнал** (`35-stage4-plan.md`,
  §3.4, WP7, Р38). У предмета хранятся броски, а не значения: значение
  считается из редкости, уровня и броска, и улучшение поднимает все свойства
  разом. Операции аккаунта идут по очереди под транзакционной блокировкой на
  аккаунт; изменение предмета, списание из `WALLET_ENTRY` и строка журнала —
  одна транзакция, повтор находит свою строку по ключу. Разобранный и
  объединённый предмет не удаляется, а помечается `removed_at`: журнал на него
  ссылается. Добыча забега — ключ `loot:<runId>`, второй предмет за один забег
  не выпадет.
- **`RUN_BOOST` — бусты, купленные на забег** (`35-stage4-plan.md` §3.5, WP8,
  Р39). Строка и списание из `WALLET_ENTRY` — одна транзакция, ключ — забег:
  повтор покупки ничего не спишет. Внешнего ключа на `RUN` нет сознательно:
  бусты покупаются **до** старта, когда строки забега ещё нет, а после старта
  покупка запрещена. Забег, который так и не начался, получает бусты назад —
  `refunded_at` и строки `boost_refund` в журнале; итог забега сверяет
  заявленные бусты с этой строкой.
- **`ACCOUNT_FUNNEL` — вехи игрока, `ACCOUNT_MESSAGING` — можно ли ему писать**
  (`35-stage4-plan.md`, WP2). Вехи ставят слушатели входа, забегов и оплаты
  одной вставкой с `COALESCE`, поэтому таблица — отметки первого раза, а не
  история: подробности времени — в сессиях. «Можно писать» меняют обновления
  площадки, а не клиент, и более раннее событие не перебивает позднее.
- **`ACCOUNT_SESSION` — запуск игры, `ACQUISITION` — откуда игрок пришёл**
  (`34-stage3-plan.md`, WP6). Сессия пишется из очереди, мимо ответа на
  вход, а повтор запуска в течение 30 секунд отсекает ключ в Redis — не
  блокировка строки, как в источнике переноса (`13-reuse-from-vpnsibcom.md`
  §6). Первое касание — самая ранняя сессия, органическая тоже; последнее —
  последняя сессия по ссылке. Обе строки считает одна вставка с
  `ON CONFLICT`. Персональных данных — минимум: подсеть вместо адреса и
  класс устройства вместо строки User-Agent (`24-attribution-and-sharing.md`
  §6). Уходят вместе с аккаунтом.
- **`ACTIVITY_DAILY` — суточные снимки аудитории** (`tasks/T-0203`, первая
  реализация витрины `mart_dau` без разрезов, `22-analytics-and-metrics.md`
  §4). По строке на **закрытые** московские сутки: DAU, WAU и MAU, считанные
  из `ACCOUNT_SESSION` окнами `[полночь (сутки − N + 1), полночь (сутки + 1))`.
  Пишет ночное задание в 00:20 по Москве (`admin-notify/activity-snapshot.job.ts`):
  закрывает все сутки от последней записи до вчерашних, на пустой таблице
  строит историю от суток первой сессии (до 400 суток за проход), вставка
  `ON CONFLICT (day) DO NOTHING` — повтор и две реплики безвредны; сутки без
  сессий — строка с нулями, а не дыра. Сессии запуска вайп не стирает, поэтому
  таблица вайпом тоже не трогается и внешних ключей не имеет. Рекорд панели
  «Чего достигли» — максимум по этой таблице и по сегодняшним, ещё не
  закрытым суткам (посчитанным на лету); при равенстве — более ранние сутки.
- **`PURCHASE` — запись бухгалтерии, а не состояние игры.** Внешние ключи
  на аккаунт и забег запрещают удаление (`Restrict`): удалить игрока, за
  которым числятся звёзды, база не даст — деньги не исчезают вместе с ним.
  Ключей идемпотентности два: `(run_id, continue_no)` — повторный счёт на то
  же продолжение возвращает ту же покупку, `telegram_charge_id` — повтор
  подтверждения оплаты ничего не удваивает. Цены две, показанная и
  списанная, и режим оплаты: тестовые звёзды не попадают в отчёт о выручке
  (`34-stage3-plan.md`, Р14). Звёзды — `int`, а не `decimal`: по протоколу
  Telegram они целые, и точность здесь не теряется. С магазина (WP10) та же
  строка — и товар каталога: `sku` вместо забега, это держит проверка базы.
  Разовый товар — `once_key` с уникальным индексом: второй счёт ложится на
  ту же строку, и дважды его не купить. Товар выдаёт магазин журналом
  кошелька ключом покупки, `fulfilled_at` — выдано. Подписку (VIP) площадка
  продлевает сама — очередной оплатой по счёту первой покупки; каждое
  продление — своя строка со своей оплатой и `renewal_of` на первую, так
  выручка и возвраты видят каждый период.
- **`PURCHASE_COMPENSATION` — компенсация самоцветами за сбой оплаты** (Р209,
  T-0435, поток — §4.40). Первичный ключ `purchase_id` — и есть правило «одна
  на покупку»: вторую строку база не пустит, а два одновременных нажатия
  упираются в него, а не в проверку в коде. Строка вставляется **до** кошелька,
  `credited_at` ставится **после**: упало между — строка есть, отметки нет, и
  повтор действия доначисляет ту же сумму из строки (кошелёк не начислит
  дважды: ключ `compensation:<покупка>`, причина `payment_compensation`).
  Внешний ключ — только на покупку (`Restrict`); аккаунт получателя и актёра
  без ключей, как в журнале аудита: запись о деньгах не должна исчезнуть вместе
  с человеком. При вайпе таблица остаётся — это история денег, как покупки.
- **`PAYMENT_RECONCILE_RUN` и `PAYMENT_DISCREPANCY` — сверка оплат с выпиской
  площадки** (Р209, T-0433, поток — §4.41). Внешних ключей нет: покупки у
  «списано, но не записано» может не быть вовсе, а аккаунт нужен только для
  показа. Уникальный ключ `(platform, kind, charge_id)` — правило «одно
  расхождение — одна строка навсегда»: повторную находку база не пустит, и
  второго сообщения команде не будет, а закрытое расхождение той же оплаты не
  заводится заново. Курсор сверки — `to_offset` последней удачной строки
  `PAYMENT_RECONCILE_RUN` (удачная — с `finished_at` и без `error`). Решение
  человека (T-0434) занимает строку условным обновлением `resolved_at is null`:
  из двух одновременных нажатий записывает одно. При вайпе обе таблицы
  остаются — это история денег.
- **`STAKEHOLDER_SHARE` — доли участников проекта** (Р217, T-0452;
  `29-admin-panel.md` §6.6). Доля действует с первого числа месяца по UTC;
  уникальность `(account_id, from_month)` — это правило «запись на тот же
  месяц заменяет прежнюю», а новый месяц — новая строка, поэтому история
  долей не правится. Конец участия — строка с нулём. Сумма долей всех
  участников на любой месяц не больше 10 000 б. п. (100 %): проверку делает
  код (`stakeholder-rules.ts`) под блокировкой `pg_advisory_xact_lock`, а
  база держит только диапазон `share_bp` и «первое число». Остаток до 100 %
  — доля владельца, строки у неё нет. Снятие роли `stakeholder` доли не
  стирает. Изменение — в журнал аудита (`stakeholders.share.set`). При
  вайпе таблица остаётся: это решения владельца о деньгах.
- **`LEDGER_ARTICLE` и места хранения — справочник учёта** (Р220, T-0460;
  `37-accounting.md` §3). Статья — расход или поступление без валюты; счёт
  статьи в нужной валюте создаётся при первой проводке одним
  `INSERT … ON CONFLICT DO NOTHING`, поэтому параллельные проводки не
  плодят дубли, а одна статья «Сервер (VPS)» принимает и рубли, и доллары.
  Место хранения — счёт-актив с `place` и необязательным шаблоном комиссии
  (`fee_*`); звёзды бота — одно место в двух счетах с общим `place`.
  Служебные статьи (`system`) не архивируются, место с ненулевым остатком —
  тоже: остаток проверяется под блокировкой счетов места. Статьи на старте и
  `place` у мест на старте вставляет миграция; при вайпе всё остаётся.
- **`LEDGER_ACCOUNT`, `LEDGER_ENTRY`, `LEDGER_LINE` — журнал учёта** (Р219,
  T-0457; `37-accounting.md` §2–§3). Проводка — запись и две и больше строк,
  которые ложатся одной транзакцией; в каждой валюте сумма строк ноль — это
  проверка ядра `@bh/ledger` до записи, а не ограничение базы. Идемпотентность
  держит уникальный `source_key`: повтор с теми же строками отдаёт ту же
  проводку, с другими — отказ `ledger_source_conflict`. **Журнал не правится:**
  триггеры `BEFORE UPDATE OR DELETE` и `BEFORE TRUNCATE` на `ledger_entry` и
  `ledger_line` отвечают «Журнал учёта не правится — исправление сторно», а
  исправление — новая проводка с `reversal_of` (уникален: сторно у проводки
  одно). Счёт с проводками не удаляется и не меняет `account_id`: внешние ключи
  `Restrict`, а смена `account_id` — это `UPDATE` строк; название счёта
  переименованием места или статьи меняется. Начальный план счетов
  вставляет миграция (`37-accounting.md` §3). `created_by` без внешнего ключа,
  как журнал аудита. При вайпе таблицы остаются. **Проводки из платежей**
  (T-0458; `37-accounting.md` §8): ключ источника `purchase:<id>:paid`,
  `:release` и `:refund`, а `purchase` с журналом внешним ключом не связана —
  задание сверки находит покупки без проводки антисоединением по `source_key`,
  срок выхода из холда лежит в `meta.releaseAt` проводки оплаты.
- **`LEDGER_OPERATION` и `LEDGER_LOAN` — ручные операции учёта** (Р220, T-0461;
  `37-accounting.md` §4 и §6). Операция хранит, **что ввёл человек** (`input`,
  причина, ссылка), и **ключ проводки**, которую из неё собрал сервер:
  `op:<id>`. Внешнего ключа на `ledger_entry` нет — связь по ключу источника,
  как у проводок из платежей; проведение идемпотентно: повторный `submit` —
  та же проводка, а сбой между записью проводки и отметкой «проведена»
  лечится повтором. Черновик правится и удаляется, проведённая операция —
  нет (только сторно, вид `reversal`); черновик, у которого проводка `op:<id>`
  уже записана, а отметки нет, тоже не правится и не удаляется — его остаётся
  провести повтором. **Заём** пишет в одной транзакции с
  отметкой «проведена» строку `LEDGER_LOAN`: тело, премию и ставку погашения
  для закрытия месяца (волна 4); счёт-обязательство `loan.<кредитор>.<валюта>`
  создаётся при первом займе (`ON CONFLICT DO NOTHING`) и общий у займов одного
  кредитора в одной валюте. Транзитные счета обмена `exchange.transit.<валюта>`
  заводятся так же, при первом обмене. `amount_usd` — оценка для порога
  второго ключа (T-0462): звезда по курсу выплаты, остальные по рынку; крупная
  операция финансов, исправление и операция без оценки ждут владельца в статусе
  `pending`, решение пишется в `decided_by/at` и `decision_note`. `receipt_image` —
  снимок чека. При вайпе обе таблицы остаются.
- **`LEDGER_PERIOD` — месяцы учёта** (Р222, T-0468; `37-accounting.md` §13).
  Месяц по UTC: открыт → на сверке → закрыт; открытому строка не нужна. Закрытие
  идёт одной транзакцией под блокировкой строки месяца (`SELECT … FOR UPDATE`):
  снимок, проводки закрытия (`close:<месяц>:r<N>:tax` и
  `close:<месяц>:r<N>:payout:<аккаунт>`, дата — день закрытия, месяц
  проводки — закрываемый) и статус `closed` ложатся вместе или не ложатся
  вовсе, а из двух одновременных закрытий записывается одно. Перед записью
  транзакция сверяет отпечаток журнала месяца (число проводок и время
  последней) с тем, по которому считался снимок: если проводка успела
  появиться, закрытие отказывает, а не считает по устаревшему. Закрытый месяц
  запирает журнал: вставка проводки читает статус месяца проводки (`period`, а
  не месяц даты) под `FOR SHARE` в своей же транзакции и отвечает 409
  `ledger_period_closed`; `FOR SHARE` конфликтует с `FOR UPDATE` закрытия, поэтому
  проводка не ложится в месяц, закрытый между проверкой и записью. Снятие
  закрытия — та же блокировка: сторно проводок закрытия этого раза под ключами
  `reopen:<месяц>:r<N>:…`, `reopened_count + 1`, статус `review`, снимок
  убирается. Номер раза в ключах и отдельный префикс `reopen:` — поэтому
  повторное закрытие не конфликтует со сторнированным первым. При вайпе таблица
  остаётся.
- **`LEDGER_CONFIRMATION` и выплаты за месяц** (Р222, T-0469; `37-accounting.md` §13).
  Участник подтверждает или оспаривает **свой** отчёт закрытого месяца: одна строка
  на `(period, account_id)`, решение можно поменять, пока ему не выплачено.
  Выплата — вид операции `payout` (`LEDGER_OPERATION`): колонки `payee`,
  `payout_period` и `override_reason` лежат в самой операции, проводка —
  `op:<id>`: место `−сумма`, обязательство получателя `+сумма` (у владельца —
  `equity.owner_draw.<валюта>`). Сумма платежа ограничена остатком долга месяца
  по снимку закрытия и сальдо счёта обязательства; премия займа учитывается
  отдельной статьёй расхода `expense.loan_premium.<валюта>` и входит в обязательство.
  Участнику — только после подтверждения (решение старше последнего закрытия
  `ledger_period.closed_at` не считается), владельцу с причиной — если участник
  молчит дольше `finance.confirm-days` или оспорил. Проверка остатка и запись
  проводки идут под замком месяца — `pg_advisory_xact_lock` на ключ
  `ledger_payouts:<месяц>`; тот же замок берут решение участника и снятие
  закрытия, поэтому выплата и снятие не расходятся: после первой проводки выплаты
  по месяцу снять закрытие нельзя (409 `ledger_period_has_payouts`). Снятие
  закрытия стирает подтверждения месяца. Сообщения участнику — уведомления
  `finance_report` и `finance_payout`, дубль в бота управляется отдельным
  ключом `bot.financeReports`; если задан `finance.my-project-url`, сообщение
  содержит кнопку в кабинет «Мой проект». При вайпе таблица остаётся.
- **`LEDGER_TEMPLATE` — шаблоны повторяющихся расходов** (Р220, T-0463;
  `37-accounting.md` §8). Шаблон хранит статью, место, обычную сумму и график
  (каждый месяц или месяц года) и **сам ничего не проводит**: «Расходы месяца»
  создаёт по каждому действующему шаблону, наступившему в периоде, **черновик**
  операции через `OperationsService.create` с `template_id` и `template_period`.
  Дублей не бывает по уникальному `(template_id, template_period)` в
  `LEDGER_OPERATION`: повтор действия и две одновременные команды дают «уже
  было», а не вторую операцию. Убранный черновик освобождает период. Внешнего
  ключа от операции к шаблону нет — операция живёт и после того, как шаблон
  забыли. Период — от прошлого месяца до следующего. Месяц годового шаблона и
  сумма больше нуля — проверки базы. При вайпе таблица остаётся.
- **Журнал аудита не связан внешним ключом с аккаунтом** и переживает его
  удаление: «кто это сделал» не должно пропадать вместе с человеком. Роли,
  наоборот, уходят вместе с аккаунтом — держать их без владельца незачем.
- **`FRIENDSHIP` — дружба, одна строка на пару** (`35-stage4-plan.md` §3.8,
  WP14). Меньший идентификатор первым — это проверка базы, а не соглашение
  кода: иначе одна дружба могла бы лечь двумя строками. Потолок друзей и
  заявок проверяется в транзакции под блокировкой строк обоих аккаунтов.
  Заявка живёт до ответа; история дружбы — в самой дружбе (`source`,
  `created_at`). Всё уходит вместе с аккаунтом. `FRIEND_GIFT` — подарок за
  игровые сутки: сутки в ключе, забранный помечается, монеты лежат в журнале
  кошелька с причиной `friend_gift` и ключом подарка.
- **`REFERRAL_BINDING` — привязка реферала** (`23-referral-and-partner-program.md`
  §2). Ключ — приглашённый: привязка одна и навсегда. Отклонённая антифродом
  остаётся строкой со статусом `rejected`, иначе её переприсвоила бы
  следующая ссылка. Награды — в журнале кошелька с причиной
  `referral_reward`: приглашённому ключом `referral_welcome:<id>`,
  пригласившему — `referral:<id>`. `FRIEND_RETURN` — возвращение ушедшего
  по ссылке друга: номер периода в ключе, награда обоим после первого забега
  ключами `friend_return:<вернувшийся>:<друг>:<период>:returned|friend`.
  `FRIEND_BONUS` — забранные ступени бонуса за число друзей; монеты —
  причиной `friend_bonus` и ключом `friend_bonus:<аккаунт>:<порог>`.
- **`FEATURE_FLAG` и `APP_SETTING` — две разные вещи.** Флаг — раскатка
  на игроков: площадка и доля, у каждого игрока своё «да» или «нет» (WP17).
  Настройка — одно значение на весь сервер: адрес чата команды,
  переключатель (WP24, Р53). Строка настройки есть, только пока её
  поменяли в панели: она сильнее окружения, а сброс удаляет строку и
  возвращает `.env`. Ключ и схема значения — в каталоге в коде
  (`modules/settings/setting-catalog.ts`); неизвестный ключ и значение не по
  схеме при чтении пропускаются. Обе таблицы без внешних ключей на аккаунт:
  «кто менял» переживает человека, как журнал аудита.
- **`INTEGRATION_SECRET` — ключи внешних сервисов из панели** (WP46, Р84).
  Как настройка: строка есть, пока ключ задали в панели, сброс возвращает
  `.env`. Но значение — только шифртекстом AES-256-GCM ключом из окружения;
  имя ключа подписано вместе со шифртекстом, и строку не переложить под
  другой ключ. `key_id` — отпечаток ключа шифрования: при его смене прежний
  читает старые строки. Длины IV и подписи держит база.
- **`OUTBOUND_PROXY` и `OUTBOUND_SERVICE_MODE` — прокси для исходящих
  запросов** (Р91, T-0065, поток — §4.30). Список прокси из панели и режим
  каждого сервиса клиента исходящих; строки режима нет — работает умолчание
  из кода (`infra/outbound/outbound-route.ts`). Пароль прокси — только
  шифртекстом тем же `SecretCipher`, что ключи интеграций; имя шифртекста —
  `proxy:<id>`, поэтому строку не переложить под другой прокси. Ни связей с
  аккаунтом, ни внешних ключей: «кто менял» переживает человека. При вайпе
  таблицы остаются — это настройка команды, а не данные игрока.
- **`PROXY_SUBSCRIPTION` и `PROXY_SUBSCRIPTION_NODE` — подписки Xray для
  прокси** (Р101, Р192, T-0093, T-0384, поток — §4.30). Подписок до десяти. Ключ
  подписки — строчные латиница и цифры (CHECK), неизменен с рождения: исходная
  подписка сохранила `main`, новые получают 12 hex. Адрес — только шифртекстом
  `SecretCipher` (имя шифртекста `proxy_subscription:<ключ>`, поэтому ключ
  менять нельзя); в панель уходит подсказка «хост …abcd». `created_at` задаёт
  порядок карточек. Секретов узла (UUID, пароль) в таблицах нет — они только в
  конфиге Xray, в файлах-частях подписок его тома и в ответе поставщика. Слот узла
  уникален на всю систему: порт входа Xray = база + слот, узел не меняет порт между
  обновлениями, а узлы разных подписок не делят вход. Транспорт, безопасность и
  flow узла и сводка своей маршрутизации подписки (T-0385) — сведения для панели,
  перебор их не использует; пусто у записанного до миграции — поля появляются при
  следующем обновлении. Выключенная подписка держит
  свои узлы и слоты — включение назад не требует загрузки. При вайпе таблицы
  остаются — это настройка команды.
- **`PROXY_TRAFFIC_HOUR` — трафик узлов Xray по часам** (Р192, T-0386, поток — §4.30).
  Считает ядро Xray на нашем сервере, а не поставщик: раз в минуту API читает счётчики
  выходов со сбросом и прибавляет их к корзине текущего часа
  (`ON CONFLICT … DO UPDATE SET up_bytes = up_bytes + EXCLUDED.up_bytes`), поэтому
  реплики пишут без замка и ничего не теряют. Внешнего ключа на подписку нет: отчёт
  соединяется с живыми подписками, строки удалённой уходят по сроку хранения —
  35 суток, удаление раз в час. В базе CHECK: час — граница часа по UTC, байты не
  отрицательны. При вайпе таблица остаётся — это служебные данные команды.
- **`AD_CONVERSION` — конверсии закупленной рекламы** (WP43, Р86, поток —
  §4.20). Журнал и очередь отправки одной таблицей. Строки не пишет ни
  забег, ни оплата: проход раз в минуту выводит их из фактов — первого
  касания `acquisition`, забегов и оплат, — поэтому упавший слушатель
  конверсию не теряет, а повтор прохода не задваивает её уникальными
  ключами. Новичок — аккаунт, созданный после клика: старый игрок,
  открывший игру по рекламе, сети не отдаётся. Оплата уходит с
  `RESTRICT`: удалить её, пока о ней знает сеть, нельзя. Строка — одно
  событие для одного назначения (T-0069): `destination` — `adsgram`, `s2s`
  или `partner`, `goal` — код события (`registration`, `purchase_first`,
  `purchase_repeat`, `d1_return`), ключи — на (клик, цель, назначение) и
  (оплата, назначение). Запуск по прямой ссылке на Mini App (T-0181, Р121)
  клика не оставляет: `click_id` пуст, метки сети лежат на самой строке в
  `network_params`, а регистрацию, первую покупку и возврат держит ключ на
  (аккаунт, цель, назначение) при пустом `click_id`. Назначения `s2s` и
  `partner` (T-0070) — отправка на адрес постбэка ссылки или, если его нет,
  партнёра-владельца: адреса лежат в `link` и `partner`
  (`postback_url`, `postback_since`, `postback_events`), строки по ним
  выводятся только из кликов, прямой запуск их не порождает. Возврат на следующий
  день (`goal = 4`, T-0071) — третий запрос прохода по кликам: у выбравших
  `d1_return` назначений, по засчитанному забегу в сутки сразу за днём первого
  засчитанного забега игрока (МСК).
- **Рассылки** (WP17, поток — §4.18). `BROADCAST` — черновик до старта,
  после — запись истории: текст неизменен, кто создал, одобрил и запустил —
  без внешних ключей. `BROADCAST_DELIVERY` — доставка каждому получателю,
  пара — ключ; её же читает сегмент следующей рассылки, чтобы не писать
  тому, кто получал недавно.
- **Журнал запросов — `OUTBOUND_CALL` и `INBOUND_MINUTE`** (Р92, поток —
  §4.30). Наблюдение за сервером, а не учёт: ни одной связи с аккаунтом.
  Исходящие — строка на попытку; входящие — сводка по минуте, методу,
  шаблону маршрута и классу статуса, без адресов. Обе таблицы чистятся
  через 7 суток, поэтому при вайпе остаются.

### 1.2 Планируемое расширение (этап 4 и дальше, ещё не реализовано)

Модель, к которой идём при переносе рекламы и рефералки
(`13-reuse-from-vpnsibcom.md` §3, §7). Приведена, чтобы решения принимались с
оглядкой на целевую картину, а не только на сегодняшнюю. Аккаунт, сессии,
касания, роли и покупки отсюда ушли: на этапе 3 они легли в базу — §1.1;
реклама — на этапе 4, там же.

```mermaid
erDiagram
    ACCOUNT ||--o{ EVENT : "порождает"
    ACCOUNT ||--o{ REFERRAL : "приглашает"
    ACCOUNT ||--o| BALANCE : "владеет"

    EVENT {
        uuid id PK
        uuid account_id FK
        enum eventType "FIRST_RUN|RUN_COMPLETED|FIRST_PURCHASE|AD_REWARD_CLAIMED|D1_RETURN"
        json payload
        datetime createdAt
    }

    REFERRAL {
        uuid id PK
        uuid inviterId FK
        uuid referralId FK
        bool isActivated "дошёл до целевой волны"
        datetime createdAt
    }

    BALANCE {
        uuid id PK
        decimal softCurrency "Decimal, никогда Float"
        datetime updatedAt
    }

    CONFIG_VERSION {
        int version PK
        int schemaVersion "совместимость со старыми клиентами"
        json snapshot
        uuid publishedBy
        datetime publishedAt
    }
```

`CONFIG_VERSION` намеренно не связана с `ACCOUNT` внешним ключом: это
неизменяемый снапшот правил игры, а не пользовательские данные
(`19-content-admin.md` §3). `BALANCE` ждёт второго товара: пока за звёзды
продаётся один второй шанс, валюта не нужна (`34-stage3-plan.md`, Р5).
`EVENT` — вехи воронки игрока, которые знает только сервер: первый забег,
первая покупка, возврат на второй день (`13-reuse-from-vpnsibcom.md` §6).
Это не клиентская аналитика — та в `ANALYTICS_EVENT` (§1.1). На этапе 3
таблица не заведена: вехи пока выводятся запросом из `run`, `purchase` и
`account_session`, а понадобится она партнёрским начислениям.

### 1.3 Привлечение, партнёры и аналитика (проектируется)

Вынесено отдельной диаграммой намеренно: это другой домен со своим циклом
жизни, и смешивать его с игровыми сущностями в одной схеме — путь к
нечитаемой картинке.

```mermaid
erDiagram
    CLICK ||--o| ACCOUNT : "атрибутирует"
    PARTNER ||--o{ PARTNER_LINK : "владеет"
    PARTNER_LINK ||--o{ CLICK : "порождает"
    PARTNER ||--o{ PARTNER_ACCRUAL : "получает"
    PURCHASE ||--o| PARTNER_ACCRUAL : "порождает"
    ACCOUNT ||--o{ SHARE : "создаёт"
    SHARE ||--o{ CLICK : "порождает"
    ACCOUNT ||--o{ ANALYTICS_EVENT : "порождает"

    CLICK {
        uuid click_id PK
        string code UK "короткий непредсказуемый"
        string utmSource
        string utmCampaign
        string referer
        string ip "усекается по истечении срока"
        string userAgent
        uuid refId "nullable"
        uuid partnerId "nullable"
        uuid shareId "nullable"
        datetime createdAt
        datetime boundAt "когда связан с игроком"
    }

    PARTNER {
        uuid partner_id PK "заведён (§1.1, WP41); здесь — поля выплат"
        string telegramId UK "вход в кабинет"
        enum payoutModel "REVSHARE|CPA_FTD|HYBRID"
        decimal revsharePercent
        int holdDays
        bool isBlocked
    }

    PARTNER_LINK {
        uuid id PK
        uuid partnerId FK
        string code UK
        string campaign
        datetime createdAt
    }

    PARTNER_ACCRUAL {
        uuid id PK
        uuid partnerId FK
        uuid purchase_id FK
        decimal amount "Decimal, не Float"
        enum status "HELD|PAYABLE|PAID|CANCELLED"
        datetime holdUntil
    }

    SHARE {
        uuid id PK
        uuid account_id FK
        enum kind "RUN_RESULT|PROFILE_CARD"
        string variant "оформление карточки, для A/B"
        enum channel "CHAT|STORY|WALL|WEB_SHARE"
        string code UK "своя ссылка на каждый шеринг"
        datetime createdAt
    }

    ANALYTICS_EVENT {
        uuid event_id PK
        string event_type "только из словаря"
        int schema_version
        uuid account_id "nullable"
        json attribution "снимок на момент события"
        json payload
        datetime occurred_at
        datetime received_at
    }
```

Три решения, которые из схемы не очевидны:

- **`CLICK` существует до игрока.** Строка создаётся в момент клика,
  когда аккаунта ещё нет; `boundAt` заполняется при первом запуске. Код
  клика (`c-<код>` в параметре запуска) уже сейчас пишется в
  `account_session.start_ref` и в касания `acquisition` (§1.1) — строка клика
  свяжется с ними по нему, задним числом тоже.
- **`ANALYTICS_EVENT.attribution` — снимок, а не ссылка.** Иначе
  перепривязка задним числом переписывает историю и отчёт за прошлый месяц
  перестаёт воспроизводиться (`22-analytics-and-metrics.md` §3.1).
- **У каждого шеринга своя ссылка.** `SHARE.code` — отдельный код на каждый
  шеринг, а не общая реферальная ссылка игрока: только так измеряется, что
  конвертит лучше (`24-attribution-and-sharing.md` §7.3).

### 1.4 Телеметрия закрытого теста (этап 2, реализовано)

Первые таблицы в проде: до авторизации, поэтому без внешнего ключа на
`USER`. Схема — `backend/api/prisma/schema.prisma`, миграции — рядом.
Подробности — `28-diagnostics.md` §5.4 и `22-analytics-and-metrics.md` §3.1.

```mermaid
erDiagram
    ANALYTICS_EVENT {
        uuid event_id PK "ключ идемпотентности"
        string event_type "только из словаря"
        smallint schema_version
        string install_id "устройство до авторизации: uuid или 32 hex"
        string platform_user_id "nullable, только при проверенной подписи initData"
        string session_id
        enum platform
        string app_version "из тега релиза"
        json payload
        datetime occurred_at
        datetime received_at
    }

    DATA_EXPORT {
        uuid export_id PK
        enum source "bot|cli"
        string requested_by "Telegram ID администратора или cli"
        datetime period_from "nullable — с начала теста"
        datetime period_to
        enum status "running|sent|failed"
        int events
        int reports
        int size_bytes
        int parts
        string error "nullable"
        datetime created_at
        datetime finished_at
    }

    DIAGNOSTIC_REPORT {
        uuid report_id PK "ключ идемпотентности"
        enum kind "bench|run"
        string schema_version "rubezh.bench.v4 и т. п."
        string app_version
        string content_hash "nullable, версия баланса"
        string install_id
        string platform_user_id "nullable"
        enum platform
        json device
        json summary "поля для выборок"
        json payload "таймлайн, события, лог ввода"
        int size_bytes
        datetime occurred_at
        datetime received_at
    }

    FEEDBACK {
        uuid feedback_id PK
        string install_id
        string platform_user_id "nullable, только при проверенной подписи"
        enum platform
        string app_version
        json answers "ответы опроса: вопрос → вариант"
        string text "свободный текст, до 2000 знаков"
        int runs "сколько забегов сыграно к моменту отзыва"
        datetime created_at
    }
```

Что важно:

- **Связи с `USER` нет намеренно.** Пользователей до этапа 3 не существует;
  на этапе 3 история закрытого теста привязывается к аккаунтам по
  `platform_user_id`, а не переписывается. Колонка `user_id` и атрибуция
  появятся миграцией вместе с кодом, который их заполняет.
- **`DATA_EXPORT` — журнал доступа к данным, а не данные тестеров**: в нём
  Telegram ID администратора, который выгружал, — это аудит (`28-diagnostics.md`
  §6.1.4), по нему же считается «с последней выгрузки».
- **`FEEDBACK` — слова игрока, а не телеметрия** (`29-admin-panel.md` §5.7).
  Живёт отдельной таблицей: в события отзыв не кладётся, там остаётся только
  факт `feedback_sent`. Уходит и в чат администраторов — база нужна, чтобы
  собрать сводку и пережить недоступный Telegram.
- **Индексы** — по времени приёма (выгрузка и очистка), по установке и по
  `(event_type, received_at)` у событий, по `(app_version, kind)` у отчётов, по
  времени создания и установке у отзывов.
- **IP не хранится ни в одной из таблиц** — он нужен только лимиту частоты
  на приёме.
- Отчёты стенда этапа 1 лежали файлами в `var/bench-reports/`; в прод они
  не переносятся — это другой формат и другие условия замера.

---

## 2. Пакеты монорепо и направления зависимостей

Стрелка означает «импортирует». Красных стрелок здесь быть не может — правила
проверяются линтом и строгой раскладкой `node_modules`
(`15-engineering-standards.md` §2.2, `16-tech-stack-decisions.md` §2.2).

```mermaid
flowchart TD
    subgraph apps["apps/ — сборки под платформы (Vite --mode)"]
        WT["web-telegram"]
        WM["web-max"]
        WV["web-vk"]
        ADM["admin<br/>панель команды"]
    end

    subgraph adapters["packages/adapter-* — платформенный слой"]
        AT["adapter-telegram"]
        AM["adapter-max"]
        AV["adapter-vk"]
    end

    SH["packages/app-shell<br/>React: дизайн-система, экраны,<br/>состояние, навигация"]
    CG["packages/core-game<br/>забег: симуляция + Phaser, content/*"]
    ST["packages/shared-types<br/>контракты, лист графа"]
    FX["packages/fx<br/>курсы валют: ядро без игры,<br/>Nest и Prisma, собирается в JS"]
    PK["packages/proxy-kit<br/>подписки Xray, конфиг спутника, пул узлов:<br/>ядро без игры, Nest и Prisma"]
    LG["packages/ledger<br/>ядро учёта: счета, проводки, сторно, остатки в bigint:<br/>без игры, Nest и Prisma; журнал в базе — модуль бэкенда"]
    PRK["packages/promo-kit<br/>модель промо-материала: форматы, слои, подстановка,<br/>правила правки партнёром: ядро без игры, Nest, Prisma и Fabric"]
    API["backend/api<br/>NestJS"]
    DT["packages/design-tokens<br/>палитра, гарнитуры, шкалы —<br/>общие у игры и панели"]

    WT --> SH
    WT --> AT
    WM --> SH
    WM --> AM
    WV --> SH
    WV --> AV

    SH --> CG
    SH --> ST
    AT --> ST
    AM --> ST
    AV --> ST
    CG --> ST
    API --> ST
    API --> FX
    API --> PK
    API --> LG
    SH --> DT
    ADM --> DT
    ADM --> PRK
```

Стрелка из `apps/web-*` в `core-game` осталась одна и узкая: приложение берёт
оттуда отпечаток контента для сведений о сборке, а в Telegram-сборке ещё и
стенд FPS-испытаний. Забег запускает оболочка, и напрямую в движок приложение
не ходит (`27-design-system-and-app-shell.md` §2–§3).

Правила проверяются тестом по исходникам — `scripts/test/layer-boundaries.test.ts`.
Линт границ (`eslint-plugin-boundaries`) остаётся возможной заменой, но правил
пока восемь, и тест с человеческим сообщением «оболочка не знает о площадках»
полезнее настройки плагина.

Чего на схеме **нет** и не должно появиться:

- стрелки из `core-game` в любой `adapter-*` — иначе движок становится
  платформозависимым и порт на MAX превращается в переписывание;
- стрелки из `app-shell` в любой `adapter-*` или в Phaser — адаптер
  приходит объектом, Phaser — отдельным чанком;
- стрелки из `core-game` в `app-shell` — движок не знает, кто рисует меню;
- стрелки между адаптерами — общее выносится в `shared-types`;
- стрелки из `core-game` в `backend/api` — игровой цикл работает офлайн;
- любых стрелок **из** `shared-types` — это лист графа;
- любых стрелок **из** `fx` — ядро курсов станет отдельным сервисом и не
  знает ни об игре, ни о Nest, ни о Prisma. Бэкенд берёт его собранным
  (`dist`), тесты и dev-запуск — исходником;
- любых стрелок **из** `ledger` — ядро учёта переходит в другие проекты и не
  знает ни об игре, ни о Nest, ни о Prisma, ни о справочнике валют
  (`37-accounting.md`, §2). Стрелка `backend/api → ledger` — журнал учёта в
  базе (T-0457): бэкенд берёт ядро собранным (`dist`), как `fx`, а проводки и
  таблицы живут в его модуле `modules/ledger`.

### 2.1 Внутреннее устройство core-game

Ключевая граница внутри пакета — между симуляцией и отрисовкой. Симуляция
обязана запускаться headless: без этого невозможны ни golden-прогоны баланса,
ни воспроизведение бага по seed'у, ни серверная перепроверка забега
(`17-testing-strategy.md` §3). Проверяется тестом по исходникам, а не только
на ревью.

```mermaid
flowchart TD
    subgraph headless["Работает без браузера и Phaser"]
        SIM["game/sim/*<br/>мир, шаг, спавн, сетка, ГПСЧ"]
        PAT["game/patterns/*<br/>поведение врагов"]
        WPN["game/weapons/*<br/>поведение оружия"]
        PRG["game/progression/*<br/>опыт, уровни, набор, пассивки"]
        RUN["game/run/*<br/>итог забега, локальный рекорд"]
        BAL["game/balance/*<br/>бот-игрок и прогон калибровки"]
        CNT["content/*<br/>враги, таймлайн, оружие,<br/>улучшения, карты, коридоры баланса"]
    end

    subgraph rendered["Требует Phaser — отдельный чанк"]
        ENG["engine/*<br/>loadRunEngine, RunSession,<br/>шина событий, хост Phaser"]
        MS["game/MainScene<br/>мир, камера, джойстик"]
        BS["game/BenchScene<br/>только dev, отдельный чанк"]
        WR["game/render/WorldRenderer"]
    end

    RC["game/render/run-camera<br/>следование и масштаб<br/>без Phaser"]

    BM["game/bench/*<br/>вердикт, автопилот,<br/>детектор просадки"]
    DG["game/diagnostics/*<br/>метрики кадра, запись забега,<br/>лог ввода — этап 2, проектируется"]

    PAT --> SIM
    SIM -- "enemy-types:<br/>возможности и параметры" --> PAT
    WPN --> SIM
    PRG --> SIM
    SIM --> WPN
    SIM --> PRG
    SIM --> CNT
    WR -- "фазы телеграфа" --> PAT
    MS --> SIM
    MS --> WR
    MS --> DG
    MS --> RUN
    MS --> OVL
    RUN --> SIM
    OVL --> RUN
    BS --> SIM
    BS --> WR
    BS --> BM
    BS --> RC
    BM --> DG
    WR --> SIM
    MS --> RC
    RC --> SIM
    BAL --> SIM
    BAL --> CNT
    ENG --> MS
    ENG --> BS
```

Связь симуляции и паттернов двусторонняя, но без цикла модулей: шаг
симуляции вызывает поведение из реестра `game/patterns/index.ts`, а мир при
создании берёт у `game/patterns/enemy-types.ts` только возможности и
параметры паттернов — этот модуль ничего из `game/sim/*` не импортирует.
Рендер читает у паттернов номера фаз, чтобы показать телеграф; сама
симуляция о рендере по-прежнему не знает — эффекты она пишет в буфер событий
(`game/sim/events.ts`).

На этапе 2 сбор метрик кадра переезжает из `game/bench/*` в общий
`game/diagnostics/*`: им пользуются и стенд, и обычный забег, а отправка
отчётов уходит из движка в оболочку (`28-diagnostics.md` §3.1).

`game/render/run-camera` лежит в подграфе рендера по смыслу, а не по
зависимостям: Phaser он не импортирует и потому проверяется обычным тестом.
Камера **только рендер** — симуляция о масштабе не знает (`26-stage2-plan.md`,
WP4.3). Единственное, что мир берёт из параметров камеры, — радиус кольца
спавна, и берёт его от максимально возможной видимой области, одинаковой на
всех устройствах. Поэтому в камере разрешён `Math.exp`, запрещённый в
симуляции: на исход забега он не влияет.

`game/balance/*` — бот-игрок и прогон калибровки (`pnpm balance:sim`,
WP4.6). Он единственный в headless-подграфе намеренно импортирует `content/*`:
смысл прогона в том, чтобы померить текущие числа, а не поведение движка. На
него распространяются те же запреты приближённой математики — иначе таблица
калибровки меняется от запуска к запуску.

`game/run/*` считает итог забега и ведёт локальный рекорд, но Phaser и DOM не
знает: его гоняет тест статистики, а позже — серверная перепроверка забега
(§3.5 там же). Хранилище он получает портом снаружи, поэтому стрелки в
адаптеры у него нет.

`engine/*` — единственная дверь, за которой начинается Phaser: публичный
`index.ts` пакета его не импортирует, а `loadRunEngine()` подгружает этот
подграф динамически. Экраны на канве (`game/overlays/*`) вместе с WP5 удалены:
пауза, выбор улучшения и смерть — React-оверлеи оболочки, `RunResult` уходит
наружу событием шины.

Чего на схеме нет и не должно появиться:

- стрелок из `game/sim/*` и `game/patterns/*` в Phaser, DOM или `bench/*` —
  симуляция ничего не знает о том, что её рисуют и замеряют;
- стрелок из `content/*` куда бы то ни было в `game/*` — контент это данные;
- `BenchScene` в основном бандле: сцена подключается динамическим импортом,
  иначе стенд испытаний уезжает игрокам.

---

## 3. Бэкенд: модули и инфраструктура

```mermaid
flowchart LR
    subgraph clients["Клиенты"]
        TG["Telegram Mini App"]
        MAX["MAX"]
        VK["VK"]
        ADMIN["Админка<br/>геймдизайнера"]
    end

    CADDY["Caddy<br/>TLS, единственный вход"]

    subgraph api["backend/api"]
        AUTH["auth<br/>initData → JWT, роли, реализовано"]
        NAME_RULES["name-rules<br/>правила фильтра имён: кэш в памяти,<br/>правка из панели, реализовано"]
        ATTR["attribution<br/>сессии, первое и последнее<br/>касание, реализовано"]
        RUNS["runs<br/>приём забегов, антифрод,<br/>рейтинг, реализовано"]
        PAY["payments<br/>второй шанс, товары и подписка за Stars: цена,<br/>счёт, подтверждение, продления, возвраты, выдача, довыдача, реализовано"]
        SHOP["shop<br/>магазин: каталог с фиксированным<br/>составом, цены способа оплаты, акции, реализовано"]
        VIP["vip<br/>подписка площадки: журнал периодов,<br/>продление, самоцветы дня, надбавка к наградам, реализовано"]
        DONATE["donations<br/>донаты проекту: счёт на любую сумму,<br/>знак «Меценат», ссылки Tribute, реализовано"]
        ADS["ads<br/>реклама: выбор сети, воронка показа,<br/>кулдаун места, реализовано ядро"]
        REF["referrals"]
        CONTENT["content<br/>версии конфигурации"]
        INGEST["ingest<br/>выключатели, Origin, лимиты,<br/>подпись запуска, реализовано"]
        EVENTS["events<br/>приём событий, реализовано"]
        DIAG["diagnostics<br/>отчёты стресс-теста, реализовано"]
        TOOLS["roles: инструменты команды<br/>режим разработчика, стресс-тест —<br/>по праву и настройке, реализовано"]
        BOT["platforms/telegram: бот<br/>вебхук или polling,<br/>маршрутизатор команд, реализовано"]
        TGADP["platforms/telegram: адаптер<br/>проверка запуска, оплата Stars,<br/>обновления оплаты, реализовано"]
        VKADP["platforms/vk: сообщество как бот для заданий<br/>вебхук Callback API, очередь vk-events,<br/>groups.isMember, messages.send, реализовано"]
        MAXADP["platforms/max: бот заданий-каналов<br/>вебхук с секретом, очередь Redis, ответы по коду,<br/>подписка вебхука у MAX, проверка подписки, реализовано"]
        WELCOME["welcome<br/>/start с карточкой, реализовано"]
        NOTIFY["admin-notify<br/>карточки отчётов и забегов<br/>на разбор, реализовано"]
        EXPORT["export<br/>выгрузка и срок хранения, реализовано"]
        FXM["fx<br/>курсы валют вокруг packages/fx:<br/>опрос под локом, снимки, реализовано"]
        LEDGER["ledger<br/>журнал учёта вокруг packages/ledger: план счетов,<br/>проводки двойной записью, ключ источника,<br/>остатки и журнал для панели, места и статьи,<br/>ручные операции; задание сверки платежей<br/>с журналом раз в 10 минут, реализовано"]
        WALLET["wallet<br/>журнал, балансы, суточные<br/>потолки, реализовано"]
        PROG["progress<br/>уровень аккаунта, награды<br/>за забег, реализовано"]
        ITEMS["items<br/>снаряжение: инвентарь, операции,<br/>добыча, подписанный снимок, реализовано"]
        BOOSTS["boosts<br/>бусты: покупка до старта,<br/>возврат, сверка в итоге, реализовано"]
        ADMINAPI["admin<br/>панель: cookie-сессия, игроки,<br/>роли, курсы, отчёты, выгрузки,<br/>ссылки, флаги, настройки, реализовано"]
        LINKS["links<br/>/r/:код вне префикса API,<br/>клики, краулеры, макросы сети<br/>на клике, реализовано"]
        ADCONV["ad-conversions<br/>конверсии закупок: проход раз в минуту<br/>под локом, событие → назначение,<br/>постбэк с повтором, реализовано"]
        FLAGS["flags<br/>фича-флаги по площадке и доле,<br/>кеш правил 30 с, реализовано"]
        SETTINGS["settings<br/>настройки без релиза: база<br/>сильнее окружения, реализовано"]
        SECRETS["secrets<br/>ключи интеграций: шифртекст<br/>в базе, панель сильнее<br/>окружения, реализовано"]
        PROXIES["proxies<br/>прокси для исходящих запросов:<br/>список и режимы сервисов из панели,<br/>пароль шифртекстом, снимок маршрутов<br/>в памяти, реализовано"]
        SUBSCR["proxies/subscription<br/>подписки Xray (до 10): обновление под замком,<br/>слоты узлов, части подписок и общий конфиг<br/>в томе, проверки узлов, учёт трафика узлов<br/>по часам, реализовано"]
        XRAYCORE["proxies/xray-core<br/>«Ядро Xray» в панели: версия из файла статуса,<br/>свежий выпуск XTLS (кэш 6 ч), совместимость из proxy-kit,<br/>запуск workflow обновления под замком, реализовано"]
        BCAST["broadcasts<br/>рассылки: сегмент, очередь<br/>с темпом площадки, реализовано"]
        FRIENDS["friends<br/>дружба, заявки, подарки,<br/>бонус за друзей, реализовано"]
        ACCSET["account-settings<br/>настройки игрока для всех устройств:<br/>слияние по ключам, реализовано"]
        NOTIF["notifications<br/>лента уведомлений: пишут модули,<br/>чистка старше 90 дней, реализовано"]
        NOTIFBOT["notifications-bot<br/>дубль в бота по выбору игрока:<br/>очередь, потолок вида, тихие часы с Р199, реализовано"]
        BOTMSGS["bot-messages<br/>правила сообщений бота: звук и тихие часы,<br/>событие bot_message_sent, сборка оформленного<br/>сообщения из RichDocument, реализовано"]
        BADGES["badges<br/>знаки меню одним ответом:<br/>счётчики соседей, реализовано"]
        HISTORY["history<br/>история имущества: чтение<br/>журналов кошелька, предметов<br/>и покупок, реализовано"]
        DAILY["daily<br/>награда дня: неделя без сброса,<br/>ступени, множитель уровня, реализовано"]
        CHANGELOG["changelog<br/>журнал обновлений по площадкам,<br/>раздача app_update пачками, реализовано"]
        PLAYERLIST["player-list<br/>список игроков для панели:<br/>фильтры, страница по индексу, реализовано"]
        WHEEL["wheel<br/>колесо: сектора от уровня,<br/>бесплатная крутка в сутки, реализовано"]
        TASKS["tasks<br/>задания и достижения: каталог в базе,<br/>прогресс от забегов, реализовано"]
        MEDIA["media<br/>картинки из панели в базе по хэшу:<br/>проверка WebP, вечный кеш, реализовано"]
        CARDS["cards<br/>картинки бота по публичному адресу:<br/>PNG в Redis по хэшу, вечный кеш, лимит, основа реализована"]
        TESTNOTICE["test-notice<br/>предупреждение об открытом тесте:<br/>принятие на аккаунт, реализовано"]
        WIPE["wipe<br/>компенсация тестеру после вайпа:<br/>выдача по кнопке, один раз, реализовано"]
        PROMOC["promo-codes<br/>промокоды и коды партнёров:<br/>ключ кода, активация, реализовано"]
        PARTNERS["partners<br/>карточки партнёров, их ссылки,<br/>привязка по первому входу, реализовано"]
        RESTR["restrictions<br/>ограничения игрока по видам и на срок:<br/>«можно ли» с кешем 30 с, снятие по сроку<br/>под локом, реализовано"]
        SEASONS["seasons<br/>недельный сезон рейтинга: таблица недели,<br/>закрытие по понедельникам UTC, награды<br/>за порог и за место, друзья, реализовано"]
        FEED["feed<br/>лента живых событий на главной:<br/>длинный забег и рекорд недели за сутки,<br/>ответ из кэша реплики, реализовано"]
        OUTBOUND["infra/outbound<br/>единый клиент исходящих запросов:<br/>метка сервиса, перебор прокси по режиму<br/>сервиса, запись о каждой попытке<br/>в приёмник, реализовано"]
        HOME["home<br/>карусель главной: до пяти слайдов<br/>по ценности из ответов соседей<br/>и слайды команды из панели;<br/>виджеты награды дня, колеса и заданий;<br/>у каждого источника таймаут, реализовано"]
        BOTMENTION["bot-mention<br/>задания «юзернейм бота» в имени и bio:<br/>проверка раз в игровые сутки через порт,<br/>награда и серия, ночной проход, реализовано"]
        EXTIDENT["external-identity<br/>связь аккаунта с MAX и VK для заданий:<br/>одноразовые коды в Redis, пары в базе,<br/>порт ExternalLinkStarters, реализовано"]
        ACHIEV["achievements<br/>витрина достижений: престиж, три любимых,<br/>престиж в строках рейтинга через порт забегов,<br/>редкость «есть у N%» фоновой задачей<br/>под локом Redis, знаки у имени: каталог,<br/>выбор знака и знак на список аккаунтов, реализовано"]
        CODEX["codex<br/>кодекс врагов: записи по итогу забега,<br/>процент в достижения лестницы codex,<br/>ответ для гайдбука, реализовано"]
        APPEAR["appearance<br/>облики героя: каталог из одиннадцати в коде,<br/>владение по состоянию аккаунта и по выдачам при чтении,<br/>выбор облика и кружка аватара, облик в строках<br/>списков через порт PublicIdentity, реализовано"]
        PLAYERS["players<br/>карточка игрока по публичному id:<br/>собирает облик, знаки, уровень, мощь, место в сезоне,<br/>числа забегов и витрину из модулей-хозяев;<br/>источник публичных id для строк списков, реализовано"]
        SECRETSCODEX["secrets-codex<br/>кодекс тайников: виды по итогу забега,<br/>число видов в достижение «Следопыт»,<br/>ответ для гайдбука, реализовано"]
        REMINDERS["reminders<br/>напоминания бота: проход раз в 10 минут<br/>под локом, курсор по игрокам, снимок таблицы<br/>недели, суточный отчёт, реализовано"]
    end

    FXSRC["Источники курсов<br/>ЦБ, ЕЦБ, ExchangeRate-API,<br/>CoinGecko, TON API, Binance"]

    ADSGRAMAPI["AdsGram<br/>api.adsgram.ai/confirm_conversion;<br/>зовёт адрес награды задания"]

    GITHUBAPI["GitHub<br/>api.github.com: последний выпуск XTLS/Xray-core;<br/>запуск xray-bump.yml ключом github.xray-update"]

    TADDYAPI["Taddy<br/>api.taddy.pro: креатив и его показы,<br/>лента обмена и проверка задания"]

    TGAPI["Telegram Bot API"]

    subgraph infra["Инфраструктура"]
        PG[("PostgreSQL<br/>источник истины")]
        REDIS[("Redis<br/>кеш, локи, ZSET, очереди")]
        QUEUE["BullMQ<br/>воркеры"]
        SIMWORKER["sim-worker<br/>отдельный процесс со своей сборкой движка:<br/>очередь content-check — проверка черновика контента,<br/>очередь replay — повтор забега по записи, реализовано"]
    end

    CDN["CDN<br/>статика игры + снапшоты конфигурации"]

    TG --> CADDY
    MAX --> CADDY
    VK --> CADDY
    ADMIN --> CADDY

    CADDY --> AUTH
    CADDY --> RUNS
    CADDY --> PAY
    CADDY -- "/api/v1/ads" --> ADS
    CADDY --> REF
    CADDY --> CONTENT
    CADDY --> EVENTS
    CADDY --> DIAG
    CADDY -- "/api/v1/tools" --> TOOLS

    EVENTS --> INGEST
    DIAG --> INGEST
    INGEST --> REDIS
    EVENTS --> QUEUE
    DIAG --> PG
    DIAG -. кому открыт стресс-тест .-> TOOLS
    DIAG -. слушатели нового отчёта .-> NOTIFY
    RUNS -. слушатели записанного забега .-> NOTIFY
    NOTIFY --> QUEUE
    TGAPI -- вебхук --> CADDY
    CADDY --> BOT
    BOT --> WELCOME
    BOT --> EXPORT
    BOT -- обновления оплаты --> TGADP
    BOT -- "очередь bot-updates" --> QUEUE
    TGADP -- проверка и подтверждение оплаты --> PAY
    PAY -- порт оплаты --> TGADP
    AUTH -- порт проверки запуска --> TGADP
    INGEST -- порт проверки запуска --> TGADP
    TGADP -- createInvoiceLink, answerPreCheckoutQuery, refundStarPayment --> OUTBOUND
    OUTBOUND -- "telegram.bot" --> TGAPI
    PAY --> QUEUE
    WELCOME -. рекорд и место .-> RUNS
    EXPORT --> QUEUE
    FXM -- раз в минуту, под локом --> OUTBOUND
    OUTBOUND -- "fx.cbr, fx.ecb, fx.erapi, fx.coingecko, fx.coinmarketcap, fx.tonapi, fx.binance" --> FXSRC
    FXM --> PG
    FXM --> REDIS
    FXM -. алерты курсов .-> NOTIFY
    RUNS -. слушатели записанного забега .-> PROG
    PROG --> QUEUE
    PROG -- монеты, награды за уровень --> WALLET
    WALLET --> PG
    PROG --> PG
    CADDY --> WALLET
    CADDY --> PROG
    CADDY --> ITEMS
    PROG -- добыча забега --> ITEMS
    PROG -. "удвоение: забор сессии места run_double" .-> ADS
    ITEMS -- цена операций, осколки разбора --> WALLET
    RUNS -- порт проверки снимка снаряжения --> ITEMS
    CADDY --> BOOSTS
    BOOSTS -- цена бустов, возврат --> WALLET
    RUNS -- порт сверки бустов --> BOOSTS
    BOOSTS --> PG
    ITEMS --> PG
    EXPORT --> PG
    QUEUE -- sendPhoto, sendDocument --> OUTBOUND

    AUTH --> PG
    AUTH --> REDIS
    AUTH -. читает правила: кэш, канал name-rules:changed .-> NAME_RULES
    AUTH -. вход → буфер в памяти → очередь name-rule-hits раз в 5 с → счётчик name_rule_hit_day .-> NAME_RULES
    NAME_RULES -. ночью 03:15 UTC под замком: account → слова в памяти → name_rule_candidate; панель → правило через NameRulesService .-> PG
    NAME_RULES --> PG
    NAME_RULES -- name-rules:changed --> REDIS
    AUTH -. слушатели входа .-> ATTR
    ATTR --> REDIS
    ATTR --> QUEUE
    RUNS --> PG
    RUNS --> REDIS
    PAY --> PG
    PAY -. забег, который продолжают .-> RUNS
    CADDY -- "/api/v1/shop" --> SHOP
    SHOP -- "счёт на товар" --> PAY
    PAY -. "выдача оплаченного: регистр выдачи" .-> SHOP
    SHOP -- "состав товара ключом покупки" --> WALLET
    SHOP -- "набор хранителя: окрас строкой выдачи (appearance_grant), окно — первая победа над Рубежом (run)" --> PG
    CADDY -- "/api/v1/vip" --> VIP
    VIP -- "счёт с периодом, отмена продления" --> PAY
    PAY -. "период за оплату, продление на площадке" .-> VIP
    PAY -. "хук: покупка не выдана — сообщение в поток «Покупки»" .-> NOTIFY
    VIP -- "самоцветы дня ключом суток" --> WALLET
    WALLET -. "надбавка к наградам: регистр надбавок" .-> VIP
    VIP -- "vip_subscription, vip_period, vip_daily" --> PG
    CADDY -- "/api/v1/donations" --> DONATE
    DONATE -- "счёт на сумму, может ли площадка принять оплату" --> PAY
    PAY -. "выдача знака и его снятие при возврате: регистры выдачи и отзыва" .-> DONATE
    DONATE -- "account.supporter_at, purchase.product = donation" --> PG
    DONATE -. "можно ли: покупки" .-> RESTR
    RUNS -. сверка продолжений с покупками .-> PAY
    RUNS -. "второй шанс: забор сессии места second_chance" .-> ADS
    RUNS -. слушатели записанного забега .-> PAY
    ADS -- "ad_network, ad_block, ad_session" --> PG
    ADSGRAMAPI -. "адрес награды задания: /api/v1/ads/adsgram/reward, секрет в пути" .-> CADDY
    ADS -. "ads/get и показы креатива; exchange/feed, exchange/check — задания ленты" .-> OUTBOUND
    OUTBOUND -. "taddy.api, taddy.exchange" .-> TADDYAPI
    ADMINAPI -. "сети, блоки, воронка показов" .-> ADS
    WHEEL -. "забор сессии места wheel_spin" .-> ADS
    DAILY -. "забор сессии места daily_double: награда дня ×2" .-> ADS
    REF --> PG
    CONTENT --> PG
    CONTENT --> CDN

    QUEUE --> PG
    QUEUE --> REDIS
    SIMWORKER -- "очереди content-check и replay: задание и итог тем же заданием" --> REDIS

    PANEL["apps/admin<br/>панель команды,<br/>свой поддомен"] -- "/api/v1/admin, cookie" --> CADDY
    CADDY --> ADMINAPI
    CADDY -- "/r/*" --> LINKS
    LINKS --> PG
    LINKS -. "порт AppLinks: ссылка запуска" .-> TGADP
    ADMINAPI -- сессии панели --> REDIS
    ADMINAPI -. сервисы и репозитории соседей .-> AUTH
    ADMINAPI -. карточка: забеги, кошелёк .-> RUNS
    ADMINAPI -. карточка: кошелёк .-> WALLET
    ADMINAPI -. курсы, заданные курсы .-> FXM
    ADMINAPI -. "остатки и журнал, право ledger.view;<br/>операции, право finance.entry.create" .-> LEDGER
    LEDGER -. "оценка размера операции по курсам" .-> FXM
    LEDGER --> PG
    LEDGER -. "задание ledger-sync: читает purchase, пишет проводки оплаты, выхода из холда и возврата; очередь ledger" .-> REDIS
    ADMINAPI -. отчёты, архив .-> EXPORT
    ADMINAPI -. флаги и выкат .-> FLAGS
    ADMINAPI -. "настройки, право settings.edit" .-> SETTINGS
    SETTINGS --> PG
    SETTINGS -- "канал settings:changed" --> REDIS
    NOTIFY -. адреса чатов команды .-> SETTINGS
    ADMINAPI -. "ключи, права secrets.view и secrets.edit" .-> SECRETS
    SECRETS --> PG
    SECRETS -- "канал secrets:changed" --> REDIS
    ADMINAPI -. "прокси и режимы, права proxies.view и proxies.edit" .-> PROXIES
    PROXIES -- "outbound_proxy, outbound_service_mode" --> PG
    PROXIES -- "канал proxies:changed" --> REDIS
    PROXIES -. пароль прокси: тот же шифр, что у ключей .-> SECRETS
    OUTBOUND -. "маршруты: прокси и режимы (снимок в памяти)" .-> PROXIES
    PROXIES -. "узлы подписки после ручных прокси" .-> SUBSCR
    SUBSCR -- "proxy_subscription, proxy_subscription_node, proxy_traffic_hour" --> PG
    SUBSCR -. "адрес подписки: тот же шифр" .-> SECRETS
    SUBSCR -. "proxy.subscription: только напрямую" .-> OUTBOUND
    SUBSCR -- "замок proxy-subscription:refresh:lock" --> REDIS
    ADMINAPI -. "подписка: обновить, проверить, права proxies.*" .-> SUBSCR
    ADMINAPI -. "ядро Xray: состояние, проверить выпуск, обновить; права proxies.*" .-> XRAYCORE
    XRAYCORE -- "кэш выпуска, замок запуска xray-core:update:lock" --> REDIS
    XRAYCORE -. "ключ github.xray-update на каждом запуске" .-> SECRETS
    XRAYCORE -- "github.api, таймаут 5 с" --> OUTBOUND
    OUTBOUND -- "github.api" --> GITHUBAPI
    OUTBOUND -- "outbound:route:сервис — какой прокси сработал, 10 минут" --> REDIS
    FXM -. ключ CoinGecko на каждом проходе .-> SECRETS
    ADCONV -- "ad_conversion; читает link_click, acquisition, run, purchase" --> PG
    ADCONV -- "лок ad-conversions:lock" --> REDIS
    ADCONV -. токен конверсий на каждой отправке .-> SECRETS
    ADCONV -- "confirm_conversion, таймаут 5 с" --> OUTBOUND
    OUTBOUND -- "ads.postback" --> ADSGRAMAPI
    ADMINAPI -- "проверка ключа интеграции: secrets.check" --> OUTBOUND
    ADMINAPI -. "журнал и повтор конверсий ссылки" .-> ADCONV
    ADMINAPI -. рассылки .-> BCAST
    BCAST --> PG
    BCAST -- "очередь broadcasts, лимитер" --> REDIS
    BCAST -. "порт Messengers: sendMessage" .-> TGADP
    BCAST -. кнопка — ссылка кампании .-> LINKS
    FRIENDS --> PG
    FRIENDS -. подарки и бонус .-> WALLET
    FRIENDS -. "порт Messengers: сообщение о заявке" .-> TGADP
    FRIENDS -. "порт MessagePreparers: приглашение сообщением" .-> TGADP
    CADDY -- "/api/v1/account/settings" --> ACCSET
    ACCSET --> PG
    CADDY -- "/api/v1/me/notifications" --> NOTIF
    NOTIF --> PG
    NOTIF -- "лок чистки" --> REDIS
    FRIENDS -. "заявка, подарок" .-> NOTIF
    ITEMS -. "редкая добыча" .-> NOTIF
    BOOSTS -. "возврат бустов" .-> NOTIF
    ADMINAPI -. "сообщение команды" .-> NOTIF
    NOTIF -. "новая строка, onCreated" .-> NOTIFBOT
    CADDY -- "/api/v1/changelog" --> CHANGELOG
    ADMINAPI -. "журнал: правка, публикация" .-> CHANGELOG
    CHANGELOG --> PG
    CHANGELOG -- "лок раздачи" --> REDIS
    CHANGELOG -. "app_update пачкой, deliverMany" .-> NOTIF
    BADGES -. "версии после «открывал»" .-> CHANGELOG
    ADMINAPI -. "список игроков" .-> PLAYERLIST
    PLAYERLIST --> PG
    CADDY -- "/api/v1/wheel" --> WHEEL
    WHEEL -- "wheel_spin, сутки по Москве" --> PG
    WHEEL -. "награда ключом крутки" .-> WALLET
    WHEEL -. "уровень аккаунта" .-> PROG
    BADGES -. "крутка ждёт" .-> WHEEL
    CADDY -- "/api/v1/tasks" --> TASKS
    TASKS -- "task_def, task_progress, task_points_claim, task_run, task_participant, task_channel_watch" --> PG
    CADDY -- "/api/v1/media/хэш.webp" --> MEDIA
    MEDIA -- "media_image" --> PG
    ADMINAPI -. "загрузка картинки и её показ в панели" .-> MEDIA
    TASKS -. "картинка годится заданию: квадрат" .-> MEDIA
    CADDY -- "/api/v1/cards/хэш.png" --> CARDS
    CARDS -- "card:png:хэш, 30 дней; лимит по адресу" --> REDIS
    RUNS -. "записанный забег, RunsHooks" .-> TASKS
    TASKS -. "награда ключом задания и срока" .-> WALLET
    BADGES -. "награды к выдаче" .-> TASKS
    ADMINAPI -. "каталог заданий и строки сетей" .-> TASKS
    TASKS -- "network_task" --> PG
    TASKS -. "задания сетей: сессия места task под потолком и паузой" .-> ADS
    ADS -. "сеть подтвердила задание, AdTaskHooks" .-> TASKS
    TASKS -. "порт ChannelMemberships: getChatMember" .-> TGADP
    ADMINAPI -. "порт SourceAvatars: аватарка канала, бота, Mini App (Р158)" .-> TGADP
    TGADP -- "telegram.web: страница бота и CDN Telegram, без перенаправлений" --> OUTBOUND
    OUTBOUND -- "telegram.web" --> TGAPI
    TASKS -. "порт ChannelMemberships: groups.isMember (Р188)" .-> VKADP
    TASKS -. "порт ExternalLinkStarters: vk.me/сообщество?ref=код" .-> VKADP
    VKADP -. "consume(vk, код, id игрока)" .-> EXTIDENT
    VKADP -- "очередь vk-events, повтор доставки по event_id" --> REDIS
    VKADP -. "ключи и сообщество: порт чтения, панель сильнее окружения" .-> SECRETS
    VKADP -. "vk.community" .-> SETTINGS
    VKADP -- "vk.api: groups.isMember, messages.send, groups.getById" --> OUTBOUND
    TASKS -. "канал другой площадки: id игрока там и ссылка на бота (Р188)" .-> EXTIDENT
    TASKS -. "порт ChannelMemberships: GET /chats/{id}/members (канал MAX, Р188)" .-> MAXADP
    MAXADP -. "порт ExternalLinkStarters: ссылка на бота; consume(max, код, id игрока)" .-> EXTIDENT
    MAXADP -- "очередь max-updates: событие bot_started до ответа 200" --> REDIS
    MAXADP -- "подписка вебхука, личное сообщение, участники канала (max.bot)" --> OUTBOUND
    EXTIDENT -- "external_identity: пара «площадка + id» за аккаунтом" --> PG
    EXTIDENT -- "ext-link:код на 30 минут, GETDEL; лимит выдачи" --> REDIS
    EXTIDENT -. "серверное событие external_account_linked" .-> EVENTS
    TASKS -. "отписка после награды: отзыв награды (revokeUpTo)" .-> WALLET
    TASKS -. "повторная отписка: закрыть партнёрские задания на 30 суток" .-> RESTR
    TASKS -. "уведомление task_unsubscribed" .-> NOTIF
    TASKS -. "очередь channel-watch: перепроверка раз в 5 минут" .-> QUEUE
    CADDY -- "/api/v1/achievements" --> ACHIEV
    ACHIEV -- "achievement_rarity, achievement_favorite; престиж из task_progress" --> PG
    ACHIEV -- "achievements:rarity:lock, лок пересчёта" --> REDIS
    ACHIEV -. "определения, прогресс «максимум» для друзей и уровня" .-> TASKS
    ACHIEV -. "сколько друзей" .-> FRIENDS
    ACHIEV -. "уровень аккаунта" .-> PROG
    ACHIEV -. "порт RunPrestige: престиж таблицы одним запросом, T-0107" .-> RUNS
    CADDY -- "/api/v1/codex/secrets" --> SECRETSCODEX
    SECRETSCODEX -- "secret_found" --> PG
    RUNS -. "записанный забег, RunsHooks: какие тайники нашёл игрок" .-> SECRETSCODEX
    SECRETSCODEX -. "число видов «максимум», награда в заданиях, T-0261" .-> TASKS
    ACHIEV -- "знаки у имени: account, vip_period, account_role, season_result, season; выбор — account.shown_emblem_id, T-0235" --> PG
    CADDY -- "/api/v1/codex" --> CODEX
    CODEX -- "codex_entry" --> PG
    RUNS -. "записанный забег, RunsHooks: кого встретил игрок" .-> CODEX
    CODEX -. "процент кодекса «максимум», награда в заданиях, T-0127" .-> TASKS
    ACHIEV -. "порт PublicIdentity (common): знак у имени для строк рейтинга, T-0240" .-> RUNS
    ACHIEV -. "порт PublicIdentity: знак у имени для строк таблицы сезона" .-> SEASONS
    ACHIEV -. "порт PublicIdentity: знак у имени для строк друзей" .-> FRIENDS
    CADDY -- "/api/v1/appearance" --> APPEAR
    APPEAR -- "облики: account (выбор), account_progress (уровень), task_progress, task_points_claim, appearance_grant (выдачи); VIP и место в сезоне — методы репозитория знаков, T-0237" --> PG
    APPEAR -. "каталог достижений: название «Грозы элит»" .-> TASKS
    APPEAR -. "порт PublicIdentity (источник appearance): облик и аватар для строк рейтинга" .-> RUNS
    APPEAR -. "порт PublicIdentity: облик и аватар для строк таблицы сезона" .-> SEASONS
    APPEAR -. "порт PublicIdentity: облик и аватар для строк друзей" .-> FRIENDS
    CADDY -- "/api/v1/players" --> PLAYERS
    PLAYERS -- "публичный id: account.public_id; уровень — account_progress через ProgressService, T-0247" --> PG
    PLAYERS -. "числа забегов по доске смотрящего" .-> RUNS
    PLAYERS -. "место в сезоне по доске смотрящего" .-> SEASONS
    PLAYERS -. "заявки и дружба: отношение смотрящего" .-> FRIENDS
    PLAYERS -. "порт PublicIdentity (источник publicId): публичный id для строк рейтинга, сезона и друзей" .-> RUNS
    PLAYERS -. "знаки и витрина достижений" .-> ACHIEV
    CADDY -- "/api/v1/me/test-notice" --> TESTNOTICE
    TESTNOTICE -- "test_notice" --> PG
    ADMINAPI -. "принял ли предупреждение" .-> TESTNOTICE
    CADDY -- "/api/v1/me/compensation" --> WIPE
    WIPE -- "tester_compensation: прочитать, отметить" --> PG
    WIPE -. "начисления по ключам покупок и wipe:*" .-> WALLET
    CADDY -- "/api/v1/seasons" --> SEASONS
    SEASONS -- "season, season_result, season_reward; итоги из run" --> PG
    SEASONS -- "seasons:[pts:]сезон:сложность, лок закрытия" --> REDIS
    RUNS -. "записанный забег и смена ранга, RunsHooks" .-> SEASONS
    SEASONS -. "награда ключом season:сезон:аккаунт" .-> WALLET
    SEASONS -. "принятые друзья для таблицы друзей" .-> FRIENDS
    SEASONS -. "ограничение рейтинга: убрать, вернуть, исключить из итогов" .-> RESTR
    CADDY -- "/api/v1/feed" --> FEED
    FEED -- "feed:events, feed:week-top:сезон:сложность" --> REDIS
    FEED -- "имена: account.display_name" --> PG
    RUNS -. "записанный забег, RunsHooks" .-> FEED
    FEED -. "расписание сезонов: рекорд недели" .-> SEASONS
    FEED -. "скрытые: закрытый рейтинг и отдельная доска" .-> RESTR
    NOTIFBOT -- "задания, окно вида" --> REDIS
    NOTIFBOT -- "можно ли писать: account_messaging" --> PG
    NOTIFBOT -. "выбор игрока" .-> ACCSET
    NOTIFBOT -. "порт Messengers: sendMessage" .-> TGADP
    NOTIFBOT -. "звук и тихие часы дубля, событие отправки" .-> BOTMSGS
    BOTMSGS -- "bot-loud:аккаунт:день, INCR + EXPIRE" --> REDIS
    BOTMSGS -. "серверное событие bot_message_sent" .-> EVENTS
    REMINDERS -. "season_overtaken, season_closing, daily_reward_ready: notify" .-> NOTIF
    REMINDERS -- "награда дня, рейтинговые забеги, account_messaging, итог суток" --> PG
    REMINDERS -- "лок прохода, курсоры, снимок, окна потолка" --> REDIS
    REMINDERS -. "расписание сезона, таблица недели" .-> SEASONS
    REMINDERS -. "bot.reminders" .-> ACCSET
    REMINDERS -. "порт Messengers: sendToChat, суточный отчёт" .-> TGADP
    TGADP -. "кнопка rm:off: bot.reminders = false" .-> ACCSET
    CADDY -- "/api/v1/me/badges" --> BADGES
    BADGES -. "новые предметы" .-> ITEMS
    BADGES -. "подарки и заявки" .-> FRIENDS
    BADGES -. непрочитанное .-> NOTIF
    CADDY -- "/api/v1/me/history" --> HISTORY
    CADDY -- "/api/v1/daily" --> DAILY
    DAILY -- "daily_reward, daily_double, сутки по Москве" --> PG
    DAILY -. "монеты и осколки ключом дня" .-> WALLET
    DAILY -. "уровень аккаунта" .-> PROG
    BADGES -. "награда ждёт" .-> DAILY
    HISTORY -- "wallet_entry, item_event, purchase" --> PG
    CADDY -- "/api/v1/flags" --> FLAGS
    FLAGS --> PG
    CADDY -- "/api/v1/me/restrictions" --> RESTR
    RESTR -- "account_restriction; отметка блокировки в account" --> PG
    RESTR -- "канал restrictions:changed, лок задачи по сроку" --> REDIS
    ADMINAPI -. "наложить и снять; отзыв сессий при блокировке" .-> RESTR
    ADMINAPI -- "возврат и выдача покупки поддержкой" --> PAY
    ADMINAPI -- "лента платежей и карточка платежа: чтение, реестр источников хронологии (Р209)" --> PAY
    ADMINAPI -- "очередь payments: брошенные задания и повтор, по одному и по покупке (Р209)" --> QUEUE
    REF -. "можно ли: награды за друзей" .-> RESTR
    FRIENDS -. "можно ли: подарки, бонус за друзей" .-> RESTR
    ADS -. "можно ли: награды за рекламу" .-> RESTR
    TASKS -. "можно ли: партнёрские задания" .-> RESTR
    RUNS -. "можно ли: рейтинг; хуки наложения и снятия — убрать из досок и вернуть" .-> RESTR
    CADDY -- "/api/v1/promo-codes" --> PROMOC
    PROMOC -. "награда ключом кампании и игрока" .-> WALLET
    PROMOC -. "можно ли: промокоды" .-> RESTR
    PARTNERS --> PG
    ATTR -. "сессия вида click или link: привязка по ссылке партнёра в слот источника" .-> PARTNERS
    PARTNERS -. "ссылки партнёра: клики и запуски теми же запросами, что в списке ссылок" .-> LINKS
    CADDY -- "/api/v1/me/home" --> HOME
    HOME -. "акции и стартовый набор" .-> SHOP
    HOME -. "VIP, если его нет" .-> VIP
    HOME -. "новые версии" .-> CHANGELOG
    HOME -. "партнёрское задание дня; кольцо суток и награды к забору" .-> TASKS
    HOME -. "виджет: неделя и завтрашняя награда" .-> DAILY
    HOME -. "виджет: крутка, джекпот, крутка за рекламу" .-> WHEEL
    HOME -. "можно ли: друзья, партнёрские задания" .-> RESTR
    HOME -. "канал проекта; слайд доната включён ли" .-> SETTINGS
    HOME -. "слайд «Поддержать проект», если есть способ поддержать" .-> DONATE
    HOME -- "home_slide; регистрация и первая оплата для аудитории" --> PG
    ADMINAPI -. "слайды команды: завести, поправить, снять" .-> HOME
    CADDY -- "/api/v1/bot-mention" --> BOTMENTION
    BOTMENTION -- "bot_mention_task: состояние, серия, очередь проверки" --> PG
    BOTMENTION -- "лок прохода bot-mention:sweep:lock, пауза bot-mention:pause; очередь bot-mention" --> REDIS
    BOTMENTION -. "награда ключом bot-mention:аккаунт:вид:сутки:ресурс" .-> WALLET
    BOTMENTION -. "порт BotMentions: getChat — имя и bio, наружу только итог" .-> TGADP
    BOTMENTION -. "включено ли и награды за сутки" .-> SETTINGS

    TG -.статика и конфиг.-> CDN
```

**Панель — модуль того же монолита** (`35-stage4-plan.md`, WP17): свои
контроллеры под `/api/v1/admin/*` и своя cookie-сессия в Redis, а данные —
через экспортированные сервисы и репозитории соседей: модуль панели сам в
базу не ходит (`36-parallel-work.md` §2). Клиент панели `apps/admin` ходит в
эти маршруты только на свой домен: Caddy поддомена панели отдаёт её статику и
проксирует `/api/v1/admin`, поэтому CORS нет, а cookie с `SameSite=Strict`
уходит сама. С игрой панель роднят только токены дизайна — движка, оболочки
и адаптеров в её бандле нет, это проверяет тест границ слоёв. Строка «пульса»
в шапке (`GET /admin/pulse`) собирает три источника через их сервисы:
`OnlineService` (онлайн), `BroadcastsService` (ход рассылки) и
`CspReportsService` (блокировки клиента за час); упавший источник даёт `null`
только своей части.

**Площадка — за портами** (`35-stage4-plan.md`, Р22, §3.11): модули домена —
вход, приёмник, оплата — не знают Telegram, а просят порты
`platforms/ports/`. Как проверяется подпись запуска, как выставляется счёт,
состоит ли игрок в канале и что значит ответ Bot API, знает адаптер
`platforms/telegram/`; у MAX и VK запуск игры — заглушки. Зато оба служат ботами для заданий (Р188): бот MAX (`platforms/max/`) и сообщество VK (`platforms/vk/`) связывают аккаунт и проверяют подписку на канал или вступление в сообщество, но игру не запускают. Выписка площадки для сверки оплат (Р209) — тоже порт: `PaymentStatements`
(`platforms/ports/payment-statement.ts`) ← адаптер Telegram на `getStarTransactions`
(`platforms/telegram/telegram-star-statement.ts`); без токена бота реестр пуст. Бот и инструменты команды в чате администраторов порта не
требуют: это наш инструмент, а не игра.

Читается так: **Postgres — источник истины, Redis — проекция.** Приём забега
пишет его в базу одной строкой по первичному ключу и только потом — место в
рейтинг Redis: упавший Redis забег не теряет, рейтинг догонит повтор итога
или пересборка (`34-stage3-plan.md`, Р4). Запись синхронная сознательно: на
нынешнем объёме это одна вставка, а очередь перед ней — первый шаг
`14-scalability.md` §4.1, когда запись станет узким местом. Уведомления и
сводка работают после ответа игроку — слушателями записанного забега.

---

## 4. Ключевые потоки

### 4.1 Авторизация

Реализовано на этапе 3 (`34-stage3-plan.md`, WP1, WP6).

```mermaid
sequenceDiagram
    participant C as Клиент (Mini App)
    participant A as auth
    participant DB as PostgreSQL
    participant R as Redis
    participant S as attribution

    C->>A: POST /api/v1/auth/telegram<br/>{ initData, client, reason }
    A->>A: подпись токеном бота,<br/>окно свежести — час
    alt подпись неверна или данные запуска устарели
        A-->>C: 401
    else
        A->>DB: найти или завести аккаунт<br/>по (platform, platformUserId)
        alt аккаунт заблокирован
            A-->>C: 403 с причиной
        else
            A->>R: SHA-256 токена продления, TTL,<br/>потолок устройств
            A-->>C: access (JWT) и refresh, аккаунт, launch.startKind
            A--)S: вход: параметр запуска из подписи,<br/>клиент, цель — без ожидания
            S->>R: окно 30 с: SET NX EX
            S->>DB: сессия и касания — через очередь sessions
        end
    end

    Note over C,A: access истёк — клиент молча продлевает сессию
    C->>A: POST /api/v1/auth/refresh { refreshToken }
    A->>R: погасить токен атомарно
    alt токен уже погашен — его украли или повторили
        A->>R: сбросить все сессии аккаунта
        A-->>C: 401 «Сессия сброшена»
    else
        A->>R: новый токен продления
        A-->>C: новая пара
    end
```

Валидация подписи — **только на сервере**. Роли в токен не входят и
проверяются по базе на каждом запросе с правом: отзыв действует сразу, а не
через четверть часа (`34-stage3-plan.md`, Р1). Сессию и касания вход не
ждёт: упавшая запись атрибуции не отменяет вход. Сессией считается только
запуск (`reason: "launch"`), а не повторный вход посреди работы. Детали и
краевые случаи — `13-reuse-from-vpnsibcom.md` §4 и §6.

### 4.2 Сдача результата забега

Реализовано на этапе 3 (`34-stage3-plan.md`, WP4).

```mermaid
sequenceDiagram
    participant C as Оболочка
    participant Q as Очередь на устройстве<br/>bh.runs.v1.pending
    participant RU as runs
    participant DB as PostgreSQL
    participant R as Redis
    participant H as Слушатели забега

    C->>Q: старт — по событию движка started
    C->>Q: итог — в конце забега
    loop по одному и по порядку, Authorization: Bearer
        Q->>RU: POST /api/v1/runs/start { runId, elapsedSec }
        RU->>DB: строка забега, status=started,<br/>начало = приём − elapsedSec
        Q->>RU: POST /api/v1/runs { runId, survivalSec, уровень, … }
        alt забег с этим runId уже записан
            RU-->>Q: ответ по записанному, а не по телу повтора
        else
            RU->>RU: вердикт: слоты оружия, время по часам сервера,<br/>темп убийств и уровней, отпечаток контента
            RU->>DB: итог с вердиктом и причинами
            opt вердикт ok и без читов
                RU->>R: MULTI: ZADD GT в доски аккаунта —<br/>runs:leaderboard:pts:{сложность} (общая)<br/>и runs:leaderboard:pts:full:{сложность} (полная) —<br/>счёт доски — очки забега;<br/>победа над стражем — ещё SADD в lb:rubezh:{сложность}
            end
            RU-->>Q: место, время лучшего по очкам забега, вердикт
            RU--)H: записан новый забег
            H--)R: сводка плейтеста — счётчики
            H--)R: подозрительный — карточка в очередь admin-notify,<br/>не чаще раза в час на аккаунт
            H--)DB: награда в очередь rewards: победа над стражем<br/>при вердикте ok платится ×2 (RUBEZH_REWARD_MUL)
        end
    end
```

Три свойства, ради которых схема такая:

- **время забега проверяет сервер своими часами.** Старт уходит в начале
  забега и ставит серверное время начала; итог длиннее прошедшего получает
  отказ. Старт, пролежавший без сети дольше `RUNS_START_MAX_DELAY_SEC`, время
  не проверяет — такой забег помечается `unverified_time` (О5);
- **повтор отвечает по записанному.** Идемпотентность — по клиентскому
  `runId`, **не** по хэшу тела: два честных забега с одинаковым счётом дали
  бы одинаковый хэш (`15-engineering-standards.md` §4.1). А ответ на повтор
  строится из базы, иначе забег сдавали бы дважды: с малым временем, чтобы
  пройти проверки, и тем же ключом — с огромным;
- **игрок не ждёт ни сводки, ни чата.** Слушатели зовутся после ответа и
  только на первую запись: повтор из очереди не посчитает забег дважды и не
  пришлёт вторую карточку;
- **досок две, а читается одна** (Р104, T-0113). Обычный аккаунт пишется в
  обе доски, аккаунт со скрытым ограничением «Отдельная доска» — только в
  полную, а ответ на итог, место и профиль берутся из доски того, кто
  смотрит. Форма ответа у всех одна (`14-scalability.md`, §4.2).
- **победа над стражем рубежа** (T-0121, Р102). Итог несёт `rubezh`; победу
  сервер проверяет сам: страж не мог пасть раньше отметки плюс минимального боя
  и позже конца забега, иначе причина `rubezh_implausible` — подозрение без
  множителя и без рейтинга. Засчитанная победа пишется в набор Redis
  `lb:rubezh:{сложность}` (accountId) вместе с рекордом, а доска читает флаги
  всей страницы одним `SMISMEMBER`. Набор — проекция, как и доски:
  пересборка собирает его заново по `run.rubezh_*` и `ranked`.
- **пролог** (T-0279, Р151) записывается тем же приёмом, но вне рейтинга и
  заданий; победа и награда — отдельный поток (§4.35).

### 4.3 Награда за просмотр рекламы (этап 4, реализовано ядро)

```mermaid
sequenceDiagram
    participant C as Клиент
    participant AD as ads
    participant N as Рекламная сеть
    participant O as Хозяин места<br/>(колесо, забег, задания)
    participant DB as PostgreSQL
    participant W as wallet

    C->>AD: POST /api/v1/ads/sessions { place, device }
    AD->>DB: сессии игрока в месте с начала вчерашних суток
    alt место на кулдауне
        AD-->>C: { available: false, reason: cooldown, retryAt }
    else ни одного подходящего блока: сеть работает на площадке игрока, блок по профилю, устройство
        AD-->>C: { available: false, reason: no_fill }
    else
        Note over AD: сеть — без выданных за час,<br/>круг от сети последней награды,<br/>внутри сети — случайный блок
        AD->>DB: INSERT ad_session (pending, срок по условию успеха)
        AD-->>C: { sessionId, network, blockId, success }
    end
    C->>N: показ блока через SDK
    N-->>C: досмотр, клик или отказ
    C->>AD: POST /api/v1/ads/sessions/{id}/result { outcome }
    AD->>DB: UPDATE шаг воронки — только открытой своей сессии
    Note over AD,DB: completed от клиента — только где успех показ
    C->>O: забрать награду места { sessionId }
    O->>AD: claim(sessionId, место)
    AD->>DB: блокировка аккаунта и места, история, кулдаун, UPDATE claimed
    alt не выполнена, окно прошло или кулдаун
        AD-->>O: отказ
    else забрана сейчас или раньше
        AD-->>O: сессия
        O->>W: награда ключом, содержащим sessionId
    end
```

Одна сессия — одна награда: забор и проверка кулдауна идут под одной
транзакционной блокировкой, а повтор после обрыва отдаёт ту же сессию, и
хозяин места дожимает награду тем же ключом кошелька. Клик и целевое
действие выполненной сессию сделает сервер — своим редиректом и постбэком
сети, следующей частью WP12, а не ответом SDK (`35-stage4-plan.md` §3.7,
«Доверие»).

### 4.3.1 Креатив сети с API — Taddy (этап 4, WP12, часть 9)

```mermaid
sequenceDiagram
    participant C as Клиент
    participant AD as ads
    participant T as Taddy API
    participant DB as PostgreSQL

    C->>AD: POST /api/v1/ads/sessions { place, device, language, premium }
    Note over AD: сеть по кругу — Taddy,<br/>у формата места доставка api
    AD->>T: ads/get { pubId, user, origin server }
    alt креатива нет, таймаут или ошибка
        AD->>DB: INSERT ad_session (failed, fail_reason)
        Note over AD: сеть на паузе места —<br/>выдача идёт к следующей сети
    else креатив есть
        AD->>DB: INSERT ad_session (pending, creative_id, view_sec)
        AD-->>C: { sessionId, network taddy, creative { ad, viewSec } }
        C->>C: наш рекламный блок, отсчёт viewSec
        C->>AD: result { shown }
        AD->>DB: UPDATE shown_at — впервые?
        AD-)T: ads/impressions { id } мимо ответа игроку
        opt игрок нажал на объявление
            C->>C: ссылка Taddy в том же касании
            C->>AD: result { clicked }
        end
        C->>AD: result { completed }
        AD->>DB: UPDATE completed — не раньше created_at + view_sec
        AD-)T: ads/view-through { id } мимо ответа игроку
    end
```

Клик Taddy считает сама — по своей ссылке в объявлении; нам он виден шагом
`clicked` в воронке. Награда — как у любой рекламы (§4.3): хозяин места
забирает выполненную сессию. Учёт аудитории — отдельно: SDK Taddy
поднимается у каждого игрока Telegram, пока у сети задан `pubId`, а `/start`
бота сервер сообщает Taddy сам (`events/start`).

### 4.3.2 Межстраничная при старте забега (этап 4, WP12, часть 10)

```mermaid
sequenceDiagram
    participant C as Клиент
    participant AD as ads
    participant F as flags
    participant DB as PostgreSQL
    participant N as Сеть: SDK или наш блок

    C->>AD: на запуске: GET /api/v1/ads/networks
    AD->>F: ads.interstitial для игрока
    AD-->>C: { networks, interstitial }
    Note over C: interstitial: false — старт забега не спрашивает вовсе
    Note over C: «Играть» — параллельно с движком,<br/>«Ещё раз» — до перезапуска
    C->>AD: POST /api/v1/ads/sessions { place: interstitial, moment: run_start }
    AD->>DB: VIP? сессии места с начала вчерашних суток
    alt VIP
        AD-->>C: { available: false, reason: pass }
    else момент не площадки, игрок вне доли или правило политики
        AD->>F: ads.interstitial для игрока
        AD->>DB: один запрос: сутки с первого входа, забеги не короче минуты,<br/>последняя показанная, оплата, ролик за награду
        AD-->>C: { available: false, reason: policy }
        Note over AD: правило и момент — в лог
    else можно
        AD->>DB: INSERT ad_session (pending)
        AD-->>C: { sessionId, network, format: interstitial }
    end
    alt выдача дольше 2 с
        Note over C: забег стартует без рекламы
        C->>AD: result { failed: late } — когда выдача всё же придёт
    else выдача успела
        C->>N: показ, срок — остаток двух секунд на скрипт и картинки
        alt не успел или отказ сети
            C->>AD: result { failed, reason }
        else показан
            C->>AD: result { completed } без ожидания
        end
    end
    Note over C: новый забег
```

Показывать ли — решает только сервер: клиент не знает ни покупок, ни
роликов за награду на других экранах. Две подряд не бывает: перед
следующей должен закончиться забег не короче минуты, а пауза между
показами — не меньше минуты. Числа политики — настройки панели, доля
игроков — флаг `ads.interstitial` (`35-stage4-plan.md` WP12, часть 10).

### 4.3.3 Задание рекламной сети — AdsGram (этап 4, WP13, часть 6)

```mermaid
sequenceDiagram
    participant C as Клиент
    participant T as tasks
    participant AD as ads
    participant DB as PostgreSQL
    participant S as SDK AdsGram
    participant N as Сервер AdsGram
    participant W as wallet

    C->>T: GET /api/v1/tasks
    T->>AD: Task-блок сети для площадки, адрес награды создан?
    T->>AD: сессия задания: открытая или новая
    AD->>DB: блокировка места task; открытая сессия сети?
    alt открытой нет
        AD->>DB: история места с начала вчерашних суток
        Note over T,AD: потолок суток и пауза — правило строки сети
        AD->>DB: INSERT ad_session (pending, cpa), если правило пускает
    end
    T-->>C: { tasks, networks: [{ network, offer | null, nextAt }] }
    C->>S: <adsgram-task> с нашими слотами: награда, «Перейти», «Забрать», «Готово»
    alt у сети нет задания
        S-->>C: onBannerNotFound — строки нет
        C->>AD: result { failed: no_fill }
    else игрок выполнил задание
        S->>N: проверка выполнения
        N->>AD: GET /api/v1/ads/adsgram/reward/секрет/id в Telegram
        AD->>DB: блокировка места; открытая сессия сети → completed
        AD->>T: AdTaskHooks: подтверждено
        T->>W: награда строки ключом сессии
        T->>AD: забор сессии
        AD-->>N: 200
        S-->>C: reward — элемент снимается, строка «проверяем»
        C->>T: GET /api/v1/tasks, пока doneToday не вырастет
    end
```

Награду даёт только подтверждение сети: шаг клиента «досмотрено» сессию
задания не выполнит — её условие успеха целевое действие. Подтверждение
без открытой сессии не даёт ничего, повтор после выдачи — тоже: сессия
уже забрана, а следующая заводится не раньше паузы. Сорвалась выдача — сеть
получает ошибку и повторяет, а не повторит — награду дожмёт следующее
открытие экрана заданий тем же ключом сессии.

### 4.3.4 Задание ленты сети — обмен трафиком Taddy (этап 4, WP13, часть 6)

```mermaid
sequenceDiagram
    participant C as Клиент
    participant A as Адаптер Telegram
    participant T as tasks
    participant AD as ads
    participant DB as PostgreSQL
    participant X as Taddy API
    participant W as wallet

    C->>T: GET /api/v1/tasks
    T-->>C: networks: [{ network taddy, delivery feed, nextAt }] — сеть не ждём
    C->>T: POST /tasks/networks/taddy/item { language, premium }
    T->>AD: задание ленты: открытая сессия или новая по правилу строки
    AD->>X: exchange/feed — без выполненных и автоматических показов
    alt задание открытой сессии пропало из ленты, игрок переходил
        AD->>X: exchange/check
        X-->>AD: true — дальше как «Проверить» ниже, строка — «Награда получена»
    else не переходил или сеть не видит выполнения
        AD->>DB: сессия → failed task_gone
    end
    AD->>DB: блокировка места task; выполненные из ленты — мимо; INSERT ad_session (creative_id)
    T-->>C: { kind: task, task: { sessionId, title, image, action, link } }
    C->>AD: result shown
    AD->>X: exchange/impressions — показ задания, однажды
    C->>A: openNetworkTask { taddy, link }
    A->>X: POST link { fields: [] } — из клиента игрока, как у SDK Taddy
    X-->>A: { result: https://t.me/бот?start=… }
    A->>A: openLink — бот внутри Telegram
    C->>AD: result clicked
    Note over C: игрок вернулся в приложение — строка проверяет сама
    C->>T: POST /tasks/networks/taddy/check { sessionId }
    T->>AD: проверка у сети
    AD->>X: exchange/check { taskId }
    alt выполнено
        AD->>DB: блокировка места; сессия → completed, если это задание игрок не выполнял
        AD->>T: AdTaskHooks: подтверждено
        T->>W: награда строки ключом сессии
        T->>AD: забор сессии
        T-->>C: { result: confirmed, doneToday, nextAt }
    else не выполнено или сеть не ответила
        T-->>C: { result: not_done | unavailable } — подсказка под кнопкой
    end
```

Награду даёт только ответ Taddy на проверку сервера: клиент её не
выполнит, а запрос с чужой сессией или с заданием, которое игрок уже
выполнял, закрывается без награды. Адрес перехода клиент спрашивает у
Taddy сам: переход сеть считает по адресу и браузеру игрока, а запросы с
одного адреса нашего сервера выглядели бы накруткой.

### 4.4 Публикация конфигурации из админки

```mermaid
flowchart TD
    D["Геймдизайнер правит<br/>черновик в админке"]
    V{"Валидация Zod<br/>+ ссылочная целостность"}
    S{"Прогон golden-сценариев<br/>на черновике"}
    DELTA["Показать дельту:<br/>волны, счёт, время до смерти"]
    STG["Публикация в staging"]
    CHECK["Проверка глазами<br/>в реальном клиенте"]
    PROD["Публикация в production<br/>версия N+1"]
    ROLL["Постепенный выкат<br/>10% → 50% → 100%"]
    BACK["Откат на версию N<br/>одним действием"]

    D --> V
    V -- "ошибка" --> D
    V -- "ок" --> S
    S --> DELTA
    DELTA -- "не то, что задумано" --> D
    DELTA -- "ожидаемо" --> STG
    STG --> CHECK
    CHECK --> PROD
    PROD --> ROLL
    ROLL -- "метрики просели" --> BACK
```

Подробности и рамки — `19-content-admin.md`.

### 4.5 Путь атрибуции: от клика до игрока

```mermaid
sequenceDiagram
    participant U as Пользователь
    participant R as Редирект-страница
    participant DB as PostgreSQL
    participant P as Платформа (Telegram/MAX/VK)
    participant API as Бэкенд

    U->>R: GET /r/{code} с UTM-метками
    R->>R: собрать UA, IP, Referer, язык, время
    R--)DB: записать CLICK (асинхронно)
    alt прямая ссылка
        R-->>U: редирект в платформу с click_id
    else через хаб
        R-->>U: страница с кнопками платформ
        U->>R: выбор платформы
        R-->>U: редирект с тем же click_id
    end
    U->>P: запуск Mini App
    P->>API: авторизация + startParam = click_id
    API->>DB: найти CLICK, проверить срок жизни
    API->>API: правила приоритета атрибуции
    API->>DB: заполнить слот источника, SESSION, ACQUISITION
    API--)DB: события app_first_open, user_registered
```

Краулер мессенджера, запрашивающий превью ссылки, кликом **не считается** —
иначе одна отправка в чат порождает фантомный клик и занижает конверсию
(`24-attribution-and-sharing.md` §3.3). Так же не считаются известные
сервисы проверки доступности: они получают страницу 200 без кеша.

### 4.6 Аналитический конвейер

```mermaid
flowchart LR
    MOD["Модули бэкенда<br/>и клиент"]
    EMIT["Эмиттер событий"]
    Q["BullMQ"]
    RD[("Redis<br/>живые счётчики")]
    W["Воркер<br/>батч-вставка"]
    PG[("PostgreSQL<br/>сырые события")]
    ROLL["Крон пересчёта<br/>витрин"]
    MART[("Витрины<br/>mart_*")]
    REPL[("Read-реплика")]
    SEM["Семантический слой<br/>метрики как код, права"]
    ADM["Админ-панель<br/>продуктовые дашборды"]
    PC["Кабинет партнёра<br/>принудительный фильтр"]
    PROM["Prometheus<br/>технические метрики API"]
    GRAF["Grafana<br/>только техника"]

    MOD --> EMIT
    EMIT --> Q
    EMIT --> RD
    Q --> W
    W --> PG
    PG --> ROLL
    ROLL --> MART
    PG -.репликация.-> REPL
    MART -.репликация.-> REPL
    REPL --> SEM
    RD --> SEM
    SEM --> ADM
    SEM --> PC
    PROM --> GRAF
```

Существенное: **продуктовая аналитика не ходит в горячие таблицы.**
Админ-панель и кабинет партнёра читают витрины на реплике через
семантический слой, живые счётчики — из Redis; Grafana смотрит только
технические метрики Prometheus (`29-admin-panel.md` §5). Иначе открытый на стене
дашборд с автообновлением становится постоянной паразитной нагрузкой на ту
же БД, которая принимает забеги (`22-analytics-and-metrics.md` §1).

### 4.7 Забег внутри оболочки (этап 2, проектируется)

```mermaid
sequenceDiagram
    participant UI as app-shell (React)
    participant E as core-game (RunSession)
    participant S as Симуляция
    participant T as Эмиттер событий

    UI->>E: loadRunEngine() — чанк Phaser<br/>(предзагружен в простое)
    UI->>E: start({ seed, mode: endless, startingWeaponId })
    UI->>T: run_started
    loop каждый тик
        E->>S: stepWorld(квантованный ввод)
    end
    E-->>UI: hud (не чаще 10 Гц)
    S-->>E: набран уровень
    E-->>UI: levelUp (симуляция стоит)
    UI->>T: upgrade_offered
    UI->>E: chooseUpgrade(optionId) → в лог ввода
    UI->>T: upgrade_chosen
    S-->>E: игрок погиб
    E-->>UI: diagnostics(сводка производительности)
    E-->>UI: finished(RunResult)
    UI->>T: run_finished + поля perf*
    opt запись диагностики включена
        Note over E,UI: в том же событии diagnostics — запись забега
        UI->>UI: конверт в очередь отправки (§4.8)
    end
```

Движок не ходит в сеть и не знает про аналитику: он отдаёт результат, а
отправкой занимается оболочка (`27-design-system-and-app-shell.md` §3.1).

### 4.8 Доставка отчёта диагностики (этап 2, реализовано)

Очередь на устройстве — `app-shell/src/state/report-queue.ts`, приёмник —
`backend/api/src/modules/diagnostics`. Стресс-тест очередь не использует: он
шлёт отчёт сам и повторяет отправку кнопкой.

```mermaid
sequenceDiagram
    participant C as Клиент
    participant O as Очередь на устройстве
    participant D as diagnostics
    participant R as Redis
    participant DB as PostgreSQL

    C->>O: положить отчёт (reportId)
    O->>D: POST /api/v1/diagnostics/reports<br/>+ initData в заголовке
    D->>R: лимит частоты: IP, installId, platform_user_id — атомарно
    alt лимит превышен
        D-->>O: 429 — отчёт остаётся, повтор по таймеру
    else тело сверх размера или не по схеме
        D-->>O: 413 / 400 — отчёт выбрасывается, client_error
    else
        D->>D: Zod-схема, проверка подписи initData
        D->>DB: INSERT ... ON CONFLICT (report_id) DO NOTHING
        D-->>O: 200 (новый или дубликат)
        O->>O: удалить из очереди
    end
    Note over O: нет сети — повтор по таймеру 15 с … 30 мин,<br/>при появлении сети и при запуске<br/>переполнение — вытеснить старый, счётчик — следующему
```

Подпись `initData` здесь не авторизует, а только подтверждает Telegram ID
тестера; неверная подпись не отклоняет отчёт, а обнуляет ID
(`28-diagnostics.md` §5.2).

### 4.9 Выгрузка данных администратору через бота (этап 2, реализовано)

```mermaid
sequenceDiagram
    participant A as Администратор (Telegram)
    participant TG as Telegram Bot API
    participant B as bot
    participant R as Redis
    participant Q as BullMQ
    participant W as Воркер выгрузки
    participant DB as PostgreSQL

    A->>TG: /export или кнопка, выбор периода
    TG->>B: вебхук + секретный токен
    B->>B: Zod-схема обновления
    B->>Q: очередь bot-updates, jobId update-{update_id} — повтор не обрабатывается
    alt from.id не в ADMIN_TELEGRAM_IDS
        B-->>TG: 200, молчание — как на неизвестную команду
    else не личный чат
        B->>TG: «только в личном чате» — без данных
    else администратор в личке
        B->>R: TTL bot:export:cooldown, SET NX bot:export:lock EX 30 мин
        alt пауза после прошлой или лок занят
            B->>TG: ответ на нажатие: «уже готовится» / «через N мин»
        else
            B->>TG: «Готовлю выгрузку…»
            B->>Q: задача «export» (период, adminId, сообщение статуса)
            Q->>W: параллельность 1
            W->>DB: data_export: running
            W->>DB: страницы по received_at курсором, пауза между ними
            W->>W: псевдонимы HMAC, NDJSON и CSV потоком в zip, части по 45 МБ
            W->>TG: sendDocument — каждая часть с подписью
            TG-->>A: архив
            W->>TG: статус меняется на итог
            W->>DB: data_export: sent
            W->>R: снять лок, пауза 5 минут
        end
    end
```

Вебхук отвечает, когда обновление записано в очередь `bot-updates`, а архив
собирает отдельный воркер выгрузки: иначе Telegram посчитает медленный ответ
ошибкой и повторит обновление. Скрытая кнопка — не защита, доступ проверяется
на каждом обновлении (`28-diagnostics.md` §6.1).

### 4.10 Спавн в бесконечном мире (этап 2, реализовано)

Мир не кончается, поэтому у спавна нет «краёв экрана», от которых можно
отсчитывать. Вместо них — два радиуса вокруг игрока: кольцо спавна и радиус
удержания (`26-stage2-plan.md`, WP4.1–WP4.4).

```mermaid
flowchart TD
    T["Отрезок таймлайна<br/>состав, темп, потолок живых"] --> B{"живых меньше<br/>потолка?"}
    B -- нет --> HOLD["долг спавна обнуляется:<br/>у потолка он не копится<br/>и не выстреливает залпом"]
    B -- да --> DIR["направление:<br/>равномерное — обычный поток,<br/>кольцо или дуга — событие"]
    DIR --> ARC{"точка за границей<br/>карты?"}
    ARC -- да --> MIR["зеркалим смещение по оси:<br/>длина не меняется"]
    ARC -- нет --> RING
    MIR --> RING["кольцо спавна:<br/>максимальная видимая область + запас"]
    RING --> LIVE["враг в мире"]

    LIVE --> FAR{"дальше радиуса<br/>удержания?"}
    FAR -- нет --> LIVE
    FAR -- да --> FWD["перенос на кольцо<br/>впереди по движению игрока"]
    FWD --> LIVE

    subgraph cleanup["Радиус удержания, продолжение"]
        PR["снаряды: таймер жизни<br/>и дистанция"]
        GEM["кристаллы: дистанция"]
        GRID["сетка коллизий:<br/>окно переезжает за игроком"]
    end
```

Три свойства, ради которых схема такая:

- **радиус кольца не зависит от устройства.** Он считается от максимальной
  видимой области карты — дальний масштаб на крайнем допустимом соотношении
  сторон плюс запас. Ни зум, ни поворот экрана, ни широкий монитор не
  показывают момент появления врага и не меняют спавн;
- **отставшие не копятся за спиной.** В бесконечном мире от кого угодно можно
  убежать; перенос вперёд сохраняет давление и не даёт пулу забиться теми,
  кого игрок никогда не встретит;
- **спавн никогда не попадает за границу карты.** Из кольца выбираются только
  допустимые дуги — смещение зеркалится по нарушенной оси, длина при этом не
  меняется, значит враг по-прежнему появляется за краем видимости.

### 4.11 Сохранения и лидерборд плейтеста (этап 2, заменено на этапе 3)

Временный путь закрытого теста (`26-stage2-plan.md`, Р19 и WP13) — подпись
`initData` на каждом запросе и Redis со сроком жизни — снят вместе с
переездом клиента на аккаунты (`34-stage3-plan.md`, WP4). Забеги, рейтинг и
профиль — §4.2; сводка и отчёты о запуске, оставшиеся от плейтеста, удалены
на этапе 4, а доступ к инструментам — `/api/v1/tools/access` (§4.12). Неотправленные итоги из
прежней очереди `bh.playtest.v1.pending` клиент переносит в новую при первом
запуске.

### 4.12 Ежедневная статистика в чат администраторов (этап 4, реализовано)

Сводка плейтеста — счётчики в Redis рядом с забегами и запусками — удалена
вместе с маршрутом `/api/v1/playtest/*` (`35-stage4-plan.md`, Р55): её данные
уже лежат в базе. Статистика считается агрегатами по таблицам за московские
сутки (`admin-notify/daily-stats.*`). Доступ к инструментам команды —
`GET /api/v1/tools/access` по праву `tools.dev` и настройке «Стресс-тест для
всех игроков».

```mermaid
sequenceDiagram
    participant T as Таймер реплики (раз в минуту)
    participant R as Redis
    participant DB as PostgreSQL
    participant TG as Telegram Bot API
    participant A as Чат статистики

    T->>T: пора? после 00:10 МСК — отчёт за вчера
    T->>R: SET stats:daily:<сутки> NX EX 3 сут
    alt другая реплика уже заняла сутки
        R-->>T: занято — ничего не делаем
    else
        T->>DB: сутки и предыдущие: аккаунты по первому касанию,<br/>сессии, забеги без читов, звёзды live, вехи воронки
        T->>TG: sendMessage — цифры и разница с прошлыми сутками
        alt сетевой сбой
            T->>R: DEL stats:daily:<сутки> — повтор в следующую минуту
        else отказ Telegram
            Note over T,R: отметка остаётся: повтор не вылечит
        end
        TG-->>A: отчёт
    end
    Note over A,T: /stats в чате статистики или в личке с правом аналитики —<br/>за сегодня с полуночи, без разницы, не чаще раза в 20 с на чат
```

### 4.13 Приём событий закрытого теста (этап 2, реализовано)

```mermaid
sequenceDiagram
    participant C as Клиент
    participant G as IngestGuard
    participant S as EventsService
    participant R as Redis
    participant Q as BullMQ «events»
    participant DB as PostgreSQL

    C->>G: POST /api/v1/events — до 100 событий<br/>+ initData в заголовке
    G->>G: выключатель (404), Origin (403), размер тела (413)
    G->>R: лимит по IP — INCRBY + EXPIRE одним скриптом
    G->>G: подпись initData → Telegram ID или null
    G->>S: пачка
    S->>S: конверт, словарь, версия, схема payload — по событию
    S->>R: лимит по установке и Telegram ID — в событиях
    alt очередь отвечает за 2 с
        S->>Q: add(batch)
        Q->>DB: воркер: createMany skipDuplicates
    else Redis недоступен
        S->>DB: createMany напрямую
    end
    S-->>C: 202 { accepted, rejected, rejectedBy }
    Note over C,DB: база недоступна — 503, пачка остаётся на устройстве.<br/>Повтор отсекает первичный ключ event_id
```

- **Redis лёг — лимит в памяти процесса** с предупреждением в лог раз в
  минуту: терять события тестеров хуже, чем на время сбоя ослабить лимит;
- **Telegram ID — только из подписи**: поле в теле события игнорируется.

### 4.14 Приветствие по /start (этап 2, реализовано)

```mermaid
sequenceDiagram
    participant U as Игрок
    participant TG as Telegram
    participant B as BotRouter
    participant S as StartCommand
    participant P as Прогресс аккаунта<br/>по Telegram ID
    participant R as Redis

    U->>TG: /start в личке
    TG->>B: вебхук или getUpdates
    B->>S: обновление
    S->>R: SET bot:start:{чат} NX EX 3 — двойное нажатие
    S->>P: рекорд, место, забеги (2 с, иначе карточка новичка)
    S->>S: язык, имя без эмодзи → ключ SHA-256 (версия шаблона внутри)
    Note over S,R: кэш file_id — общий слой картинок бота,<br/>common/card/card-cache.ts, его же берут картинки сообщений
    S->>R: GET bot:card:{ключ}
    alt file_id есть
        S->>TG: sendPhoto(file_id) — без рендера и загрузки
    else нет или Telegram его забыл
        S->>S: сцена 1200×675 (мир, облик, знак) + колонка → SVG → PNG шрифтом Russo One (одинаковые рендеры склеиваются)
        S->>TG: sendPhoto(PNG) + кнопка «Играть»
        TG-->>S: file_id крупнейшего размера
        S->>R: SET bot:card:{ключ} file_id EX 30 дней
    end
    TG-->>U: карточка с подписью на языке игрока
```

### 4.17 Награда за забег (этап 4, реализовано)

`35-stage4-plan.md`, WP4. Итог забега пишется синхронно, как на этапе 3, а
награда — заданием очереди: волна итогов после поста в канале не ждёт опыта и
монет.

```mermaid
sequenceDiagram
    participant C as Клиент
    participant R as runs
    participant Q as Очередь rewards
    participant P as progress
    participant W as wallet
    participant DB as Postgres

    C->>R: POST /runs — итог забега
    R->>DB: забег одной строкой, вердикт
    R-->>C: место и рекорд
    R--)Q: слушатель записанного забега — задание с ключом run_id
    Q->>P: формула награды: монеты и опыт, а забегу с читами, отклонённому или короче 30 с — ничего
    P->>DB: строка награды ON CONFLICT и прибавка опыта — одна транзакция
    P->>W: монеты run:<runId>:coins, награды за уровень level:<аккаунт>:<уровень>
    W->>DB: журнал и баланс, суточный потолок
    P->>DB: сколько легло после потолка
    C->>P: GET /progress/runs/:runId — с растущей паузой, пока не посчитано
    P-->>C: монеты, опыт, новый уровень — экран итогов и шапка
```

Повтор задания безопасен целиком: опыт держит ключ строки награды, монеты —
ключ кошелька. Упало между опытом и монетами — повтор найдёт строку и
доначислит по тому же ключу. Redis недоступен — награда считается сразу, мимо
ответа игроку.

### 4.16 Вход в бота, воронка и «можно писать» (этап 4, реализовано)

`35-stage4-plan.md`, WP2. Кто нажал `/start`, тот уже наш: аккаунт заводится
в канале площадки, до первого открытия игры.

```mermaid
sequenceDiagram
    participant U as Игрок
    participant TG as Telegram
    participant S as platforms/telegram<br/>приветствие /start
    participant A as auth
    participant H as Слушатели входа<br/>attribution, funnel, messaging
    participant DB as Postgres
    participant M as platforms/telegram<br/>обновления о разрешении

    U->>TG: t.me/<бот>?start=c-<код>
    TG->>S: /start c-<код>
    S->>A: enterChannel: имя, юзернейм, параметр
    A->>DB: аккаунт — одна вставка, аватар не затирается
    A--)H: вход с местом «канал» — без ожидания
    H->>DB: сессия и касание (очередь sessions), веха entered, «можно писать»
    S-->>U: карточка приветствия — даже если запись упала
    Note over U,DB: позже — вход в игру, забеги, оплата
    H->>DB: вехи: открыл игру, первый забег, второй, пятый, D1, D7, покупка
    U->>TG: блокирует бота
    TG->>M: my_chat_member: kicked
    M->>DB: «писать нельзя» — если событие не старше записанного
```

Вехи — дата первого раза: одна вставка с `ON CONFLICT` и `COALESCE`, и
повтор события ничего не двигает. Воронка — `count(веха)` рядом с первым
касанием: `pnpm --filter backend-api funnel:report`.

### 4.15 Покупка второго шанса за Stars (этап 3, реализовано)

```mermaid
sequenceDiagram
    participant U as Игрок
    participant C as Клиент
    participant P as payments
    participant DB as Postgres
    participant TG as Telegram
    participant B as BotRouter
    participant Q as Очередь payments

    U->>C: смерть — забег ждёт решения
    C->>P: POST /payments/continue/quote { runId, continueNo, elapsedSec }
    P->>DB: забег: чей, начат ли по часам сервера, не закончен ли
    P-->>C: priceStars — клиент только показывает
    U->>C: «Продолжить за N ⭐»
    C->>P: POST /payments/continue/invoice
    P->>DB: purchase pending — или та же, если счёт уже выставляли
    P->>TG: createInvoiceLink(XTR, payload = purchaseId)
    P-->>C: invoiceUrl
    C->>TG: openInvoice(invoiceUrl)
    TG->>B: pre_checkout_query — в очереди bot-updates с приоритетом
    B->>P: чей счёт, та ли сумма, свежий ли, жив ли забег
    P->>TG: answerPreCheckoutQuery — до 10 секунд
    P-)DB: отметка проверки в purchase — после ответа площадке, не ждётся
    TG->>B: successful_payment — сообщением в личке
    B->>Q: подтверждение, jobId от id оплаты
    Q->>DB: pending → paid, telegram_charge_id UK
    C->>P: GET /payments/{id} — пока не granted
    P-->>C: granted: true
    C->>C: continueRun — продолжение выдал сервер (Р13)
```

- **Право на продолжение — по `successful_payment`, а не по ответу
  `openInvoice`** (`34-stage3-plan.md`, Р13): ответ Mini App — подсказка,
  что можно перестать ждать.
- **Подтверждение идёт через очередь оплаты**: обновление уже лежит в
  очереди `bot-updates` (T-0027), а подтверждение — своим заданием, которое
  повторяется, пока запись не пройдёт. Redis недоступен — запись сразу, не
  прошла и так — ошибка в лог со всеми полями оплаты.
- **Проверка оставляет след в покупке** (T-0430, Р209): время и отказ
  последней проверки — две колонки `checkout_at` и `checkout_refusal`, их
  читает карточка платежа в панели («пройдена» или «отказ — счёт устарел»).
  Отметка пишется **после** ответа площадке и не ждётся: у Telegram на весь
  ответ десять секунд. Сбой записи — предупреждение `checkout_mark_failed`
  в логе, а не ошибка. Проверка продления подписки идёт по счёту первой
  покупки и перезаписывает её отметку.
- **Отказаться от денег можно только на проверке.** После
  `successful_payment` звёзды уже у нас, и дальше остаётся только возврат.
  Его сервер делает сам — через ту же очередь, с повтором: тестовая оплата
  (Р14), продолжение, которое не взяли (оплата пришла к закрытому забегу
  или забег записан без него), вторая оплата того же продолжения и оплата
  без покупки. Заказ возврата пишется в базу раньше обращения к Telegram —
  после перезапуска очередь поднимает незавершённые оттуда.

---

### 4.16 Вход в панель и действие под cookie-сессией (этап 4, реализовано)

Серверная часть панели (`35-stage4-plan.md`, WP17, часть 1). Сессия панели
— не токен игрока: cookie `HttpOnly; SameSite=Strict` только на маршруты
панели, в Redis — хэш токена и срок без продления. Права — тем же гвардом,
что у игры: гвард панели кладёт в запрос тот же `account`.

```mermaid
sequenceDiagram
    participant B as Браузер панели
    participant AD as admin
    participant RO as roles
    participant DB as PostgreSQL
    participant R as Redis

    B->>AD: POST /api/v1/admin/session/dev { devUser }
    AD->>AD: панель включена? флаг разработчика?<br/>лимит по адресу
    AD->>DB: найти или завести аккаунт
    AD->>RO: роли аккаунта — по базе, не из cookie
    alt ролей нет или аккаунт заблокирован
        AD-->>B: 403
    else
        AD->>R: SET admin:session:<sha256> EX ttl,<br/>SADD admin:sessions:<аккаунт>
        AD->>DB: аудит admin.login
        AD-->>B: Set-Cookie HttpOnly SameSite=Strict<br/>Path=/api/v1/admin, роли и права
    end

    Note over B,AD: любой запрос панели — cookie, изменяющий — ещё и X-Requested-With: rubezh-admin
    B->>AD: POST /api/v1/admin/players/:id/ban { reason }
    AD->>R: GET admin:session:<sha256>
    alt сессии нет или истекла
        AD-->>B: 401
    else
        AD->>DB: аккаунт жив, роли всё ещё есть
        AD->>RO: право players.ban
        AD->>DB: блокировка, аудит было → стало
        AD->>R: отозвать сессии игры и панели игрока
        AD-->>B: 201 { account, revokedSessions }
    end
```

Отзыв роли и блокировка действуют сразу: роли перечитываются на каждом
запросе, а сессии панели отзываются в тот же момент. Без входа — не
задан `JWT_ACCESS_SECRET` — панель отвечает 404 на всё, включая вход.

**Вход через бота** — на проде единственный (`29-admin-panel.md` §8). Выше
показан вход разработчика; через бота до выдачи cookie путь другой:

```mermaid
sequenceDiagram
    participant B as Браузер панели
    participant AD as admin
    participant R as Redis
    participant BOT as бот Telegram
    participant A as Администратор

    B->>AD: POST /api/v1/admin/session/bot
    AD->>R: HSET admin:panel-login:<запрос><br/>хэш секрета, код, браузер, сеть, EX 300
    AD-->>B: запрос, секрет, код, t.me/<бот>?start=panel-<запрос> и диплинк tg://resolve
    B->>A: QR и кнопка «Открыть Telegram» — диплинком, запасная ссылка на t.me (запрос открыт вместе со страницей)
    A->>BOT: /start panel-<запрос> (личка)
    BOT->>AD: запрос ещё ждёт?
    BOT->>A: код, браузер, сеть — «Войти» / «Это не я»
    A->>BOT: «Войти»
    BOT->>AD: подтвердить — от Telegram ID нажавшего
    AD->>AD: аккаунт, роли, блокировка
    AD->>R: ждущий → подтверждён (Lua, один раз)
    loop раз в 2 секунды, до 5 минут
        B->>AD: POST .../bot/poll { запрос, секрет }
        AD->>R: подтверждён? — забрать и удалить (Lua)
    end
    AD->>R: SET admin:session:<sha256>
    AD-->>B: Set-Cookie сессии, роли и права
```

### 4.25 Выдача роли владельца или администратора (этап 4, реализовано)

Правило двух ключей (`29-admin-panel.md` §3.4): панель только открывает запрос,
а роль выдаёт подтверждение в личном чате с ботом — тем, кто выдаёт. Остальные
роли, снятие любой роли и машина разработчика (`AUTH_DEV_LOGIN`) подтверждения
не требуют и работают как раньше.

```mermaid
sequenceDiagram
    participant B as Браузер панели
    participant AD as admin
    participant R as Redis
    participant BOT as бот Telegram
    participant A as Тот, кто выдаёт
    participant RO as roles

    B->>AD: POST /api/v1/admin/roles/grant { цель, role: admin }
    AD->>RO: право roles.assign, выдача не себе
    AD->>R: SET admin:role-confirm:<запрос> EX 600<br/>кто выдаёт, кому, какую роль
    AD-->>B: { granted: false, confirm: { ссылка, срок } }
    B->>A: «Открыть бота»
    A->>BOT: /start role-<запрос> (личка)
    BOT->>AD: prompt — Telegram ID нажавшего = открывшего?
    BOT->>A: кому и какую роль — «Выдать» / «Отмена»
    A->>BOT: «Выдать»
    BOT->>AD: confirm — от Telegram ID нажавшего
    AD->>R: GETDEL — запрос забирается один раз,<br/>чужому возвращается с остатком срока
    AD->>RO: grant — права проверяются заново
    RO->>RO: роль, аудит roles.assign
    AD-->>BOT: granted / already / no_right
    BOT->>A: итог в том же сообщении
    B->>AD: «Готово» — список ролей перечитывается
```

### 4.18 Рассылка из панели (этап 4, реализовано)

Базовые рассылки (`35-stage4-plan.md`, WP17; `29-admin-panel.md` §7). Одна
и та же функция условия считает аудиторию в панели и набирает получателей
на старте, поэтому оценка и отправка не расходятся. Темп общий на все
рассылки и реплики: лимитер очереди живёт в Redis.

```mermaid
sequenceDiagram
    participant P as Панель
    participant BC as broadcasts
    participant DB as PostgreSQL
    participant Q as Очередь (Redis)
    participant M as Порт Messengers
    participant TG as Telegram Bot API

    P->>BC: POST /admin/broadcasts/:id/start
    BC->>DB: count(сегмент): можно писать, не заблокирован
    alt аудитория больше порога и нет чужого одобрения
        BC-->>P: 403 approval_required
    else
        BC->>DB: черновик → sending, INSERT доставок ON CONFLICT DO NOTHING
        BC->>DB: аудит broadcast.start
        BC->>Q: задание-пачка
        BC-->>P: { audience }
    end

    loop пачка: темп площадки × batchSec, одна за batchSec на всю очередь
        Q->>BC: задание
        BC->>DB: рассылка всё ещё sending?
        BC->>DB: взять получателей: срок захвата, SKIP LOCKED
        BC->>M: send(игрок, текст, кнопка /r/<код>)
        M->>TG: sendMessage
        alt доставлено
            BC->>DB: sent, sent_at
        else 403 или нет чата
            BC->>DB: blocked, «можно писать» — нет
        else 429 или сбой сети
            BC->>DB: отсрочка, остаток пачки отпущен
            BC->>Q: следующая пачка через retry_after
        end
    end
    BC->>DB: очередь пуста — done
```

Пауза и отмена видны со следующей пачки — через несколько секунд. После
перезапуска идущие рассылки поднимаются сами; лишнее задание безопасно:
одну строку два задания не возьмут.

### 4.19 Выход версии: журнал обновлений и уведомление (этап 4, реализовано)

Журнал обновлений (`35-stage4-plan.md`, Р61, WP31). Публикация отвечает
панели сразу; раздачу ведёт проход под распределённым локом — таймером раз в
минуту и толчком от публикации. Курсор и поколение раздачи — в строке
`changelog_release`, поэтому перезапуск продолжает с места, а публикация
посреди прохода начинает раздачу заново, и старый проход её курсор не
перепишет.

```mermaid
sequenceDiagram
    participant P as Панель
    participant CL as changelog
    participant DB as PostgreSQL
    participant F as Раздача (под локом)
    participant N as notifications

    P->>CL: POST /admin/changelog/publish { version }
    CL->>DB: черновики версии → published_at
    CL->>DB: раздача версии: площадки строк, поколение, курсор с начала
    CL->>DB: аудит changelog.publish
    CL-->>P: { published, release }
    CL-)F: толчок

    loop пачка по 500, не больше 40 за проход
        F->>DB: аккаунты площадок после курсора: не заблокирован, заходил за 90 дней
        F->>N: deliverMany(app_update, ключ app_update:<версия>)
        N->>DB: INSERT … ON CONFLICT DO NOTHING RETURNING
        F->>DB: курсор — только своего поколения, пачка неполная — done
    end
```

В бота выход версии не дублируется: о крупных обновлениях команда пишет
рассылкой (§4.18, T-0019).

Игрок спрашивает `GET /api/v1/changelog` — строки своей площадки по версиям
из памяти реплики, открыл журнал — `POST /api/v1/changelog/seen` с самой
поздней публикацией из ответа; знак меню — версии, вышедшие после.

### 4.20 Конверсии закупленной рекламы (этап 4, реализовано)

Трекинг закупок (`35-stage4-plan.md`, Р86, WP43). Ссылка сети отдаёт адрес
с макросами, переходник сохраняет подставленное сетью на клике, а
регистрация и покупки новичка уходят в кабинет сети. Конверсии выводятся из
фактов проходом раз в минуту — ни забег, ни оплата о сети не знают.

Слой «событие → назначение» (T-0069): игра порождает события
`registration`, `purchase_first`, `purchase_repeat` и `d1_return` (возврат на
следующий день, T-0071), а получатели — назначения `adsgram`, `s2s`, `partner` — адаптеры
с общим контрактом. Какое назначение что получает, проход берёт из одного
набора (`destinations/destination-targets.ts`); сервис отправляет то, что
подготовило назначение. Подключены три адаптера: AdsGram, «адрес сети» (`s2s`) и
«партнёр» (`partner`) — последние два на общем шаблоне адреса постбэка
(T-0070, схема ниже).

```mermaid
sequenceDiagram
    participant AG as AdsGram
    participant U as Пользователь
    participant L as links (/r/:код)
    participant DB as PostgreSQL
    participant C as ad-conversions (под локом)
    participant D as назначение AdsGram
    participant S as secrets

    AG-->>U: реклама: /r/<код>?campaign=…&record=…
    U->>L: клик
    L--)DB: link_click + network_params (белый список профиля сети)
    L-->>U: запуск игры с c-<клик>
    Note over U,DB: вход: acquisition.first_start_ref = клик, аккаунт создан после клика
    AG-->>U: прямая ссылка: t.me/<бот>?startapp=l-<код>_campaign-…_clickid-…_record-…
    Note over U,DB: клика у сервера нет: вход по подписанному initData, first_start_kind = link,<br/>first_start_param = весь параметр с метками (до 512 знаков)

    loop раз в минуту
        C->>DB: дописать регистрации: первый забег от 30 с за 7 суток или первый запуск
        C->>DB: дописать покупки: live, оплачена, без возврата, отлежалась 10 минут, за 30 суток
        C->>DB: то же для запуска по прямой ссылке (direct-launch-sweep): метки из first_start_param в network_params строки, click_id пуст
        Note right of DB: ON CONFLICT DO NOTHING — повтор не задваивает
        C->>DB: созревшие pending, до 100
        C->>D: подготовить запрос по событию
        D->>S: токен конверсий
        alt токена нет
            C->>DB: ждёт, причина no_token, проверка через 5 минут
        else нет record и campaign
            C->>DB: skipped, причина no_macros
        else
            C->>AG: confirm_conversion?token&record&goaltype (или tgid и campaignid)
            alt 2xx
                C->>DB: sent
            else 408, 429, 5xx, таймаут
                C->>DB: повтор через 1, 5, 15, 60 минут … до суток
            else отказ по сути
                C->>DB: failed — повторить можно из панели
            end
        end
        C->>DB: макросы кликов и network_params конверсий старше 31 суток → NULL
    end
```

Токен в логи не попадает: адрес постбэка пишется с `token=***`. Аккаунты
команды пишутся пропущенными (`team`) — их отправляют руками, чтобы
проверить связку с кабинетом.

Постбэки на свой адрес (`s2s` и `partner`, T-0070): партнёр дописывает к ссылке
`click_id` и `sub1`…`sub5`, переходник сохраняет их на клике, а события новичка
— регистрация, покупки и возврат на следующий день, какие выбраны у адреса, —
уходят GET-запросом на адрес ссылки или партнёра. Прямой запуск `l-<код>` этим
назначениям строк не даёт — у него нет клика. Возврат — третий запрос прохода
по кликам (`click-launch-sweep.ts`): засчитанный забег в игровые сутки (полночь по
Москве) сразу за днём первого засчитанного забега.

```mermaid
sequenceDiagram
    participant U as Игрок
    participant L as links (/r/:код)
    participant DB as PostgreSQL
    participant C as ad-conversions (под локом)
    participant T as назначения s2s и partner
    participant R as приёмник постбэка

    U->>L: клик: /r/<код>?click_id=…&sub1=…
    L--)DB: link_click.network_params: click_id, sub1…sub5<br/>(ссылка с партнёром или своим адресом)
    L-->>U: запуск игры с c-<клик>

    loop раз в минуту
        C->>DB: набор назначений: адрес ссылки, иначе адрес партнёра;<br/>события и postback_since — у того, чей адрес действует
        C->>DB: дописать регистрации и покупки по кликам после postback_since<br/>(прямые запуски s2s и partner не порождают)
        C->>DB: дописать возвраты: у выбравших d1_return, засчитанный забег<br/>в сутки сразу за днём первого засчитанного забега (МСК)
        C->>DB: созревшие pending + адрес ссылки или партнёра
        C->>T: подготовить запрос
        alt адрес снят
            C->>DB: skipped, причина no_address
        else в шаблоне {click_id}, а в клике его не было
            C->>DB: skipped, причина no_click_id
        else адрес не прошёл проверку: не https, логин, порт,<br/>внутренний адрес по имени или по тому, во что оно разрешается
            C->>DB: failed без повтора (имя не разрешилось — повтор)
        else
            T->>R: GET адрес с макросами, redirect: manual, event_id = conversion_id
            alt 2xx
                C->>DB: sent
            else 408, 429, 5xx, таймаут
                C->>DB: повтор по расписанию, тот же event_id
            else 3xx, 4xx
                C->>DB: failed — перенаправления не выполняются
            end
        end
    end
```

В лог идёт `https://host/path?***`, в журнал — текст без адреса и без тела ответа.

### 4.21 Ограничение рейтинга (этап 4, реализовано)

`35-stage4-plan.md` WP44, часть 2. Доски — проекция в Redis, поэтому
модуль забегов сам убирает ограниченного и возвращает его по сроку;
модуль ограничений зовёт его хуками и о рейтинге не знает.

```mermaid
sequenceDiagram
    autonumber
    participant P as Панель
    participant R as restrictions
    participant RR as runs: RatingRestrictions
    participant DB as Postgres
    participant Z as Redis: доски
    participant G as Игрок

    P->>R: наложить «рейтинг» (или блокировку)
    R->>DB: account_restriction
    R->>RR: хук «наложено»
    RR->>Z: ZREM из досок всех сложностей
    G->>RR: итог забега — рейтинг закрыт?
    RR-->>G: да: забег ranked = false, rating_restricted<br/>сообщили — «не в рейтинге», молча — место из тени
    loop раз в минуту, под локом runs:rating-restrictions:lock
        RR->>DB: кому рейтинг закрыт сейчас
        RR->>Z: ZREM — вдруг вернулся гонкой
    end
    Note over R: срок вышел или сняли
    R->>RR: хук «снято» (задача restrictions раз в минуту)
    RR->>DB: лучший рейтинговый забег — сданные под ограничением не в счёт
    RR->>Z: ZADD GT
    alt не вышло
        R-->>R: строка не сведена — повтор через минуту
    end
```

В тени (молчаливое ограничение) игрок видит доску, профиль, итог забега
и карточку `/start` с собой на месте, которое занял бы лучшим забегом,
включая сданные в тени, — среди настоящих игроков. В досках его нет, и
другие его не видят; карточка игрока в панели показывает правду.

Сомнительный рекорд, поставленный до ограничения, ограничение не чистит —
модератор снимает конкретный забег с рейтинга (часть 3б):

```mermaid
sequenceDiagram
    autonumber
    participant P as Панель: «Рекорды в рейтинге»
    participant S as runs: RunsService
    participant DB as Postgres
    participant Z as Redis: доски

    P->>S: не учитывать забег, причина
    S->>DB: ranked = false — только если был рейтинговым
    alt рейтинг игроку открыт
        S->>DB: лучший оставшийся рейтинговый забег сложности
        S->>Z: точная запись его времени или ZREM
        S->>DB: ещё раз — вдруг сдан забег между чтением и записью
        S->>Z: ZADD GT, если он лучше
    else рейтинг закрыт ограничением
        Note over S,Z: доску не трогаем — хук «снято» вернёт игрока<br/>по сроку уже без снятого забега
    end
    S->>DB: аудит players.run.unrank с причиной
```

«Вернуть» — тот же путь в обратную сторону: вернуть можно только забег,
снятый модератором, — без читов и не под ограничением, с честным
вердиктом или признанный честным разбором; аннулированный разбором
возвращается только отменой аннулирования.

Решения разбора забега (Р203, T-0419) ведут в те же `setRanked`: решение
пишется условным обновлением `run.review_outcome`, а доски и недельная
таблица текущего сезона пересчитываются по базе. Закрытые сезоны,
`season_result`, награды и кошелёк не меняются:

```mermaid
sequenceDiagram
    autonumber
    participant P as Панель: отчёт забега
    participant V as runs: RunReviewService
    participant S as runs: RunsService
    participant DB as Postgres
    participant Z as Redis: доски

    P->>V: «Честный» / «Аннулировать» / «Вернуть забег»
    V->>DB: UPDATE run SET review_outcome … WHERE прежнее состояние допустимо
    alt обновление не прошло (гонка)
        V->>DB: перечитать строку — то же решение, отказ или повтор
    else решение записано
        V->>DB: аудит players.run.honest / annul / restore
        alt «Аннулировать» и забег в рейтинге
            V->>S: setRanked(false) — снять с досок
        else «Честный» или «Вернуть забег», забег годен для рейтинга
            V->>S: setRanked(true) — вернуть в текущие доски
        end
        S->>DB: лучший оставшийся рейтинговый забег сложности
        S->>Z: доска сложности; недельная таблица текущего сезона — по базе
        S->>DB: аудит players.run.unrank / rerank
    end
    V-->>P: отчёт забега (RunReportView)
```

### 4.22 Предпросмотр черновика из панели (этап 4, реализовано)

`35-stage4-plan.md` WP32, Р83. Панель показывает черновик тем же
компонентом, что игрок: страницей клиента `preview/` во фрейме. Сети и
входа у страницы нет — черновик целиком приходит сообщением.

```mermaid
sequenceDiagram
    autonumber
    participant F as Панель: форма
    participant R as Панель: рамка телефона
    participant P as Клиент: preview/
    participant API as API: /api/v1/media

    F->>R: черновик на каждое изменение
    R->>P: iframe src = VITE_PREVIEW_URL<br/>(политика панели: frame-src — только он)
    P->>R: postMessage «готова» — адресу панели из VITE_ADMIN_URL
    R->>R: от своего источника и своего фрейма?
    R->>P: postMessage черновик — источнику страницы
    P->>P: от адреса панели и от родительского окна?<br/>схема черновика — реестр по виду
    P->>API: картинка по хэшу, если задана
    P-->>F: слайд тем же SlideView, что у игрока
    Note over R: «готова» не пришла за 6 с — объяснение,<br/>какой адрес не настроен
```

Страница — своя сборка (`apps/web-telegram/vite.preview.config.ts`):
вторым входом игры общий с игрой модуль ушёл бы в общие чанки, и
раскладка первой загрузки поехала бы от страницы, которую игрок не
открывает. Встроить клиент во фрейм политика позволяет Telegram Web и
панели — и больше никому.

### 4.23 Ответ бота на обычное сообщение (этап 4, реализовано)

Обработчик «по умолчанию» маршрутизатора бота (`28-diagnostics.md` §6.1.2,
T-0020): срабатывает, только если ни один обычный обработчик обновление не
взял. Окно в 10 минут на человека держит Redis; нет Redis — бот молчит.

```mermaid
sequenceDiagram
    autonumber
    participant U as Игрок
    participant T as Telegram
    participant R as BotRouter
    participant F as BotFallbackReply
    participant RD as Redis

    U->>T: «привет» в личном чате с ботом
    T->>R: обновление
    R->>R: обработчики по порядку: никто не взял
    R->>F: обработчик по умолчанию
    F->>F: личка, есть текст, не бот?
    F->>RD: SET bot:fallback:{id} NX EX 600
    alt ключ уже был или Redis недоступен
        F-->>R: взято, ответа нет
    else первое сообщение в окне
        F->>T: sendMessage: подсказка и кнопка «Играть»
        T-->>U: подсказка, куда писать команде
    end
```

### 4.24 Внешний возврат звёзд (этап 4, реализовано)

Игрок вернул звёзды сам — по спору или через поддержку Telegram (`refunded_payment`,
`35-stage4-plan.md`, T-0023). Деньги уже ушли, поэтому из покупки забирается то,
что от неё осталось. Свои возвраты (тестовая оплата, продолжение, которое не
взяли, вторая оплата) ничего не забирают: там выдачи не было или она не нужна.

```mermaid
sequenceDiagram
    autonumber
    participant T as Telegram
    participant H as Обработчик оплаты
    participant Q as Очередь payments
    participant C as PaymentConfirmation
    participant DB as Postgres purchase
    participant V as PurchaseRevocation
    participant S as Магазин
    participant W as Кошелёк
    participant P as VIP
    participant R as Ограничения аккаунта
    participant N as Карточка в чат команды

    T->>H: refunded_payment (charge_id, время)
    H->>Q: задание refunded, jobId от charge_id
    Q->>C: refunded(charge_id, время)
    C->>DB: markRefunded: paid → refunded, refundReason
    alt покупки с таким charge_id нет
        C-->>Q: лог refund_unmatched, выполнено
    else refundReason = external
        C->>V: revoke(покупка, момент возврата)
        alt товар из магазина
            V->>S: отзыв shop_item
            loop каждый ресурс кошелька
                S->>W: revokeUpTo(ключ начисления, ключ отзыва)
                W->>W: строка refund_revoke на min(начислено, баланс)
            end
        else VIP
            V->>P: отзыв vip
            P->>DB: cutPeriod: период обрезан до момента возврата, следующие сдвинуты
            P->>T: выключить продление; отказ площадки не мешает
            P->>DB: продление cancelled, by = game
        end
        V-->>C: строки отзыва
        alt первый раз или покупки аккаунту ещё не закрыты
            C->>R: imposeBySystem: «Покупки», бессрочно, автора нет, аудит от системы
            C->>N: хук onExternalRefund: карточка «Возврат звёзд»
        else повтор, покупки уже закрыты
            C->>C: ни второго наложения, ни второй карточки
        end
        C->>C: если первый раз или повтор закрыл ещё открытый аккаунт — лог payment_refunded с revoked
    else наш возврат
        C->>C: ничего не забирается
    end
    alt отзыв упал
        C-->>Q: ошибка — повтор с растущей паузой
        Note over Q: после последней попытки — тревога в чат администраторов (T-0004)
    end
```

- **Повтор обработки безопасен и доделывает отзыв.** Отзыв вызывается при каждой
  обработке возврата, а не только при первой: упал на втором ресурсе — повтор
  не спишет первый заново (ключ отзыва `refund:{purchase}:{resource}`) и
  доберёт остальное. У VIP обрезанный период второй раз ничего не отнимает.
- **Забирается не больше начисленного и не больше баланса.** Потраченное не
  возвращается, баланс в минус не уходит (CHECK в базе). Списание в истории
  имущества — «Возврат звёзд за покупку» в разделе покупок.
- **VIP: неиспользованный остаток периода.** Прошедшая часть остаётся игроку,
  будущая убирается, следующие периоды цепочки сдвигаются назад на убранное;
  продление выключается, чтобы Telegram не списал следующий месяц.
- Модуль оплаты не знает ни кошелька, ни VIP: каждый владелец товара
  регистрирует свой отзыв в `PurchaseRevocation`, как уже регистрирует выдачу.
- **После отзыва покупки аккаунту закрыты до разбора (T-0024).** Система
  накладывает бессрочное ограничение «Покупки» (причина «Возврат оплаты»), в
  аудите автора нет, а команда сразу получает карточку «↩️ Возврат звёзд».
  Магазин и VIP с ним не выставляют счета, оплата по уже выставленному счёту
  отказывает, продление подписки проходит. Снимает ограничение человек в
  панели.
- **Повтор закрывает аккаунт, если первая попытка не успела.** `markRefunded`
  отмечает возврат уже на первой попытке, поэтому у повтора `firstTime`
  ложно: без проверки сбой на наложении оставил бы аккаунт открытым без
  следа. Повтор накладывает ограничение и шлёт карточку, только если покупки
  ещё не закрыты; закрытому аккаунту — ничего.

### 4.26 Приём обновлений бота (этап 4, реализовано)

Сначала очередь, потом ответ (`28-diagnostics.md` §6.1.3, T-0027): обновление
записано в Redis до того, как Telegram получит «принято», поэтому перезапуск
процесса не теряет его, в том числе сообщение об успешной оплате. Опрос
(`polling`) кладёт обновления в ту же очередь и сдвигает смещение только после
записи всей пачки.

```mermaid
sequenceDiagram
    autonumber
    participant T as Telegram
    participant W as Вебхук bot
    participant Q as BullMQ bot-updates
    participant K as Воркер очереди
    participant R as BotRouter
    participant H as Обработчик

    T->>W: POST /bot/webhook + секретный токен
    W->>W: секрет за постоянное время, Zod-схема обновления
    W->>Q: add, jobId update-{update_id}, приоритет: оплата 1, остальное 2
    alt записано
        W-->>T: 200 accepted
    else Redis недоступен или нет ответа за 2 с
        W-->>T: 503 — Telegram повторит доставку сам
    end
    Q->>K: задание
    K->>R: dispatch(обновление)
    R->>H: обработчики по порядку, по умолчанию — последний
    alt handled или unhandled
        K-->>Q: выполнено — id помнится час
    else failed (обработчик упал)
        K-->>Q: ошибка — повтор с растущей паузой, до 5 попыток
        Note over K,Q: последняя попытка — лог bot_update_abandoned, id помнится сутки
    end
```

- **Повторы одного `update_id` не обрабатываются дважды**: id задания —
  `update-{update_id}`. Так же отсекается повтор после ответа 503, если запись
  всё же дошла, и пачка опроса, которую забрали заново.
- **Повтор задания безопасен**: запись оплаты идемпотентна по id оплаты, второй
  ответ на `pre_checkout_query` Telegram не примет, приветствие отсекает
  двойное нажатие своим окном.
- **Оплата — первой**: `pre_checkout_query` надо ответить за 10 секунд, поэтому
  её задания идут с приоритетом 1. Приоритет получают и обычные обновления —
  2: BullMQ берёт задание без приоритета раньше любого приоритетного, и оплата
  встала бы за всеми `/start`.

### 4.27 Закрытие недельного сезона (этап 4, реализовано)

Раз в 15 минут (`seasons/season-close.job.ts`, планировщик BullMQ с одним id)
сервер закрывает **все** просроченные сезоны: сервер лежал две недели — закроет
обе, по порядку. Включается ключом `seasons.start-date`; пока он пуст, проход —
одно чтение настройки.

```mermaid
sequenceDiagram
    autonumber
    participant J as Задание BullMQ
    participant S as SeasonsCloseService
    participant R as Redis
    participant P as Postgres

    J->>S: closeDue(now)
    S->>S: сезоны с начала до последнего закончившегося
    S->>R: SET seasons:close:lock токен NX PX
    alt лок занят другой репликой
        S-->>J: ничего, следующий проход через 15 минут
    else лок взят
        S->>P: какие из сезонов уже закрыты
        loop каждый незакрытый сезон по порядку
            S->>P: транзакция: INSERT season ON CONFLICT DO NOTHING
            alt строка не вставлена (закрыла другая реплика)
                P-->>S: 0 строк — пропустить, события нет
            else вставлена
                S->>P: INSERT season_result — два rank(): общая без аккаунтов с отдельной доской, полная по всем; строка из доски аккаунта
                S->>P: UPDATE season_result: division по place и board_size (рубин / золото / серебро / бронза)
                S->>P: INSERT season_reward пачками — награда за место или за порог
                S->>P: UPDATE season: players, rewarded
                P-->>S: коммит
                S->>S: лог season_closed
            end
        end
        S->>R: снять лок, только если токен свой
    end
```

- **Три слоя защиты, каждый ловит своё.** Расписание с одним id — задание берёт
  одна реплика. Лок Redis с токеном — вторая, всё же запустившая закрытие,
  уходит сразу, а чужой лок не снимается. Первичный ключ `season_key` — если
  лок потерялся: вторая транзакция ждёт на вставке строки сезона, после
  коммита первой получает ноль строк и ничего не пишет.
- **Итоги — из `run`, не из Redis.** Окно `finished_at` — понедельник 00:00
  включительно, следующий понедельник 00:00 исключительно (UTC); только
  `ranked = true` и законченные забеги. Аккаунты с закрытым рейтингом на
  момент закрытия исключены целиком: без места и награды. Доска аккаунта
  определяется на тот же момент правилом живой таблицы: ограничение
  «Отдельная доска» не снято и срок не вышел; общая считается без таких
  аккаунтов — места плотные, `board_size` и порог `MIN_BOARD` по самой таблице.
- **Награду игрок забирает сам** (`POST /api/v1/seasons/:key/claim`): монеты
  по ключу `season:<сезон>:<аккаунт>`, затем `pending → claimed` условным
  `UPDATE`. Сбой между шагами награды не теряет: повтор найдёт монеты по ключу.

### 4.28 Счётчик онлайна: пинг, пересчёт, ответ (этап 4, реализовано)

Любой запрос под сессией игрока — активность (`AuthGuard` не ждёт Redis), а
клиент шлёт пинг только в тишине. Пересчёт раз в 15 с — одно задание BullMQ на
все реплики. Пороги применяет сервер (`online/online.service.ts`).

```mermaid
sequenceDiagram
    autonumber
    participant C as Клиент
    participant G as AuthGuard
    participant O as OnlineService
    participant R as Redis
    participant J as Задание online (раз в 15 с)
    participant A as Панель

    C->>G: любой запрос с токеном
    G--)O: touch(аккаунт) — без ожидания
    O--)R: ZADD online:app:площадка, PFADD online:day:сутки
    C->>O: POST /online/ping { inRun }
    O->>R: ZADD или ZREM online:run:площадка
    O->>R: GET online:counts
    R-->>O: готовые числа
    O-->>C: online, inRun, todayPlayed — null ниже порога, nextPingSec
    J->>O: recount(now)
    O->>R: ZREMRANGEBYSCORE старше окна, ZCARD, PFCOUNT
    O->>R: SET online:counts
    O->>R: рекорд выше прежнего — SET online:peak
    A->>O: GET /admin/online
    O-->>A: по площадкам, итог и рекорд, без порогов
```

- **Запись не блокирует ответ.** Сбой Redis при отметке активности — строка
  `warn` не чаще раза в минуту; запрос игрока проходит.
- **Читают готовое.** Пинг делает один `GET`; считает только задание, поэтому
  нагрузка на Redis не растёт с числом игроков.
- **«Сегодня играли»** — HyperLogLog на игровые сутки (Москва): точность около
  1%, память постоянная.

### 4.29 Отчёты политики источников: браузер → API → Redis → панель (этап 4, реализовано)

Политика Telegram-сборки просит браузер сообщать о каждом заблокированном
адресе (`report-uri`, Р108), а сервер копит сводку, по которой список
разрешённых адресов рекламных SDK дополняется точно. Приём открыт без входа,
лимит — по адресу; из тела берутся только директива и имя хоста
(`csp-reports/csp-report-parse.ts`).

```mermaid
sequenceDiagram
    autonumber
    participant B as Браузер игрока
    participant X as Caddy
    participant S as CspReportsController
    participant R as Redis
    participant A as Панель

    B->>X: POST /api/v1/csp-reports (application/csp-report)
    X->>S: проксирует запрос
    S->>R: лимит rl:csp-reports:ip — не больше 300 в минуту с адреса
    S->>S: тело → директива и хост, остальное отбрасывается
    S->>R: Lua: HINCRBY csp:count, HSET csp:last, EXPIRE 30 суток
    Note over S,R: пар уже 200 и пара новая — INCR csp:overflow
    S-->>B: 204
    A->>S: GET /admin/csp-reports (diagnostics.view)
    S->>R: HGETALL csp:count, csp:last, GET csp:overflow
    S-->>A: директива, хост, число, момент; свежие сверху
```

- **Базы нет.** Сводка живёт в Redis, ограничена 200 парами и устаревает за
  30 суток после последней записи; кнопки сброса нет.
- **Сбой Redis не роняет приём:** лимит уходит на память процесса, запись
  отчёта теряется со строкой `warn` не чаще раза в минуту.
- **Чужого не хранится:** ни путей и параметров адреса, ни адреса страницы, ни
  данных игрока — ни в Redis, ни в логе.

### 4.30 Журнал запросов: исходящие и входящие (этап 4, реализовано хранение)

Команде видно, какие запросы приходят на сервер и какие уходят наружу (Р92).
Исходящие пишет клиент `infra/outbound` через сменный приёмник; входящие
считает хук `onResponse` в `http-app.ts`. Читает журнал раздел «Запросы»
панели — задача T-0061.

```mermaid
sequenceDiagram
    autonumber
    participant K as Код сервера (Outbound.forService)
    participant B as BufferedOutboundSink
    participant P as Postgres
    participant C as Игрок, панель
    participant H as Хук onResponse
    participant I as InboundCounter
    participant R as Redis
    participant J as JournalRollup

    K->>B: write(запись о попытке) — в память, вызов не ждёт
    B->>P: раз в 5 с и при остановке: createMany, потолок буфера 2000
    C->>H: запрос обслужен, ответ ушёл
    H->>I: count(метод, шаблон маршрута, статус, время) — без /health*
    I->>R: MULTI: HINCRBY число, HINCRBY корзина, EXPIRE 2 часа
    J->>R: раз в минуту под локом request-journal:lock: HGETALL прошедших минут
    J->>P: INSERT … ON CONFLICT DO UPDATE — прибавляет к строке минуты
    J->>R: DEL ключа минуты после записи
    J->>P: раз в сутки: DELETE старше 7 суток пачками по 5000
```

- **Запись исходящих не тормозит вызов.** Приёмник синхронный и не бросает;
  при всплеске лишнее сверх 2000 записей отбрасывается со счётчиком и `warn`
  раз в минуту. База не принимает пачку три сброса подряд — пачка выбрасывается.
- **Redis лёг — входящие не считаются** 10 секунд подряд, минута теряется,
  запрос игрока не ждёт и не падает.
- **Повтор переноса не задваивает:** ключ минуты удаляется после записи, а
  запоздавшая запись в давнюю минуту прибавится отдельной порцией. Минуту
  берут не раньше, чем через 5 секунд после её конца.
- **Низкая кардинальность:** в ключе — шаблон маршрута, а не адрес; ни
  идентификаторов игроков, ни query в сводке нет.

#### Перебор прокси в клиенте исходящих (Р91, T-0065)

Какие попытки сделает вызов, решают режим сервиса и список включённых прокси
из панели (`OutboundRoutes`, снимок в памяти, обновляется раз в 30 с и по
сообщению Redis). Каждая попытка — своя запись журнала с `via`: `direct` или
id прокси.

```mermaid
sequenceDiagram
    autonumber
    participant K as Код сервера (Outbound.forService)
    participant O as Outbound
    participant T as OutboundRoutes (снимок в памяти)
    participant R as Redis
    participant D as Сервис напрямую
    participant X as Прокси

    K->>O: fetch(адрес, опции)
    O->>T: modeOf(сервис), list()
    Note over O: direct_only или прокси нет — одна прямая попытка, как раньше
    O->>R: GET outbound:route:сервис — только если прокси больше одного
    Note over O: attemptPlan: direct, затем прокси по порядку, запомненный — первым из прокси
    O->>D: попытка 1, предел 3 с (если за ней есть ещё)
    D--xO: сетевой сбой, таймаут, 403 или 451
    O->>X: попытка 2 через undici или SOCKS5, предел 5 с (последней — срок вызывающего)
    X-->>O: ответ сервиса (в том числе 404 и 5xx)
    O->>R: SET outbound:route:сервис EX 600 — не ждёт
    O-->>K: ответ первой удачной попытки или последней
```

- **Что не повод идти дальше:** любой ответ сервиса, кроме 403 и 451, и
  отмена вызывающим. Сигнал вызывающего — общий предел на все попытки: вышел
  его срок — клиент останавливается, а не пробует следующий прокси.
- **Тело-поток** повторно не отправить: такой запрос идёт одной попыткой.
- **`proxy_only` без включённых прокси** — ошибка со словами, а не прямой
  запрос в обход режима; запись в журнал не пишется, попытки не было.
- **Память маршрута — подсказка:** Redis лёг — план без запомненного, вызов
  не падает и не ждёт дольше 300 мс.

#### Подписки Xray: от адреса до SOCKS-входа (Р101, Р192, T-0093, T-0384, T-0386)

Подписок до десяти, у каждой свой ключ; узлы всех включённых подписок идут в общий
перебор. Адрес каждой подписки обновляется по расписанию (раз в `proxy.subscription.refresh-hours`,
не меньше интервала поставщика, потолок 168 часов) и кнопкой «Обновить сейчас»,
не чаще раза в минуту. Узлы становятся прокси для клиента исходящих: на узел один
SOCKS-вход контейнера Xray в сети `tunnel` (без выхода наружу, порты не
публикуются).

```mermaid
sequenceDiagram
    autonumber
    participant S as ProxySubscription (расписание, кнопка)
    participant R as Redis (замок)
    participant P as Поставщик подписки
    participant K as @bh/proxy-kit
    participant V as Том xray-config
    participant X as Контейнер Xray (run.sh)
    participant O as Outbound (клиент исходящих)
    participant N as Узел подписки
    participant T as TrafficCollector (раз в минуту)

    S->>R: SET proxy-subscription:refresh:lock NX PX 120000
    S->>P: GET адрес (сервис proxy.subscription, напрямую; DNS проверен, путь в журнале /***, заголовки User-Agent, x-hwid и x-device-os)
    P-->>S: список ссылок (base64 или текст) либо JSON-конфиги Xray
    S->>K: parseSubscription, assignSlots (слоты вне чужих, в пределах доли)
    S->>V: subscriptions/ключ.json, часть подписки, права 0600
    S->>K: buildXrayConfig по частям всех включённых подписок
    S->>T: flush: снять счётчики до перезапуска Xray (сбой запись не останавливает)
    S->>V: config.json атомарно: временный файл и rename
    S->>S: транзакция: узлы подписки заменены, итог, трафик, срок
    X->>V: раз в 5 с: хеш конфига изменился?
    X->>X: xray run -test; принят — перезапуск, нет — прежний конфиг остаётся
    S->>O: узлы в перебор: socks5://xray:порт, лучшие по задержке после ручных прокси
    O->>X: запрос через SOCKS-вход узла
    X->>N: исходящее подключение узла (VLESS, VMess, Trojan, Shadowsocks)
    T->>X: API ← счётчики Xray: QueryStats «outbound», со сбросом (gRPC по сети tunnel, раз в минуту)
    X-->>T: прибавки по тегам out-подписка-узел, счётчики в Xray обнулены
    T->>T: proxy_traffic_hour: прибавление к корзине текущего часа
```

- **Сбой поставщика не обнуляет пул:** сеть, код ответа, формат, ноль подходящих
  узлов, нет каталога тома — узлы и конфиг остаются прежними, меняется только
  итог в строке подписки. Повтор после неудачи — через 15 минут. Сбой одной
  подписки не трогает узлы остальных: их части в томе на месте.
- **Конфиг собирается из частей:** секретов узлов в базе нет, а обновление одной
  подписки не должно терять узлы остальных. `config.json` — части всех
  *включённых* подписок; выключенная подписка в конфиг не входит, но её часть и
  слоты остаются.
- **Файла конфига нет** (том пересоздан, сервер переехал), а части на месте: тик
  пересобирает конфиг из них без запроса к поставщикам. Нет части включённой
  подписки (в том числе первый тик после выкатки Р192, для исходной `main`) —
  тик обновляет её сразу, не через период; не больше трёх подписок за тик,
  дольше всех ждущая первой. Каталога тома нет или прошлое обновление
  провалилось — не трогаем, действует повтор через 15 минут.
- **Доля входов:** `XRAY_SLOT_COUNT / число подписок`, считаются все, и выключенные.
  Создание новой подписки снимает у остальных узлы сверх новой доли (не
  отвечающие, затем не проверенные, затем с большей задержкой); узлы сверх
  доли — в итоге обновления.
- **Всё, что меняет конфиг** (обновление, сборка, создание, включение и
  выключение, удаление), идёт под одним замком `proxy-subscription:refresh:lock`;
  занят — 409, правка в базу не пишется. Сначала файлы тома, потом база.
- **Конфиг пишется раньше таблицы:** нет контейнера Xray — узлы, которых он не
  видит, в таблицу не попадают.
- **Проверка узла** — запрос на ipify через узел (как «Проверить» у ручного
  прокси), не раньше 20 секунд после записи конфига: Xray перезапускается.
  Проверяет та реплика, что держит замок; остальные собирают пул из таблицы.
- **Учёт трафика** (T-0386): в конфиге Xray — блоки `stats`, `policy.system` и `api`
  только со службой `StatsService` на `0.0.0.0:XRAY_STATS_PORT` внутри сети `tunnel`;
  порт не публикуется. Чтение — со сбросом: реплики читают без замка и не получают
  одних и тех же байт. Не записалось в базу — прочитанное ждёт в памяти процесса
  (до 10 000 строк) и прибавляется на следующем чтении. Перезапуск Xray (новый конфиг,
  сбой) обнуляет счётчики: перед записью конфига API снимает их сам, при сбое
  теряется до минуты учёта. Счётчик выхода без узла (`block`, служебные) пропускается.
- **В перебор не все узлы:** `proxy.subscription.candidates` лучших здоровых на
  всю систему (по задержке, у каждой подписки свой фильтр стран), после ручных
  прокси. Узел в пуле и в журнале запросов — `<ключ подписки>:<ключ узла>`.

### 4.31 Донат проекту: заказ, оплата, знак, возврат (этап 4, реализовано серверная часть)

Игрок поддерживает проект звёздами на любую целую сумму в пределах способа
оплаты площадки (Р109, `35-stage4-plan.md`, T-0157) и получает знак
«Меценат». Игровых ценностей у доната нет. Донат идёт цепочкой магазина (§4.15):
счёт, подтверждение очередью, возвраты и довыдача — прежние; отличается вид
покупки (`donation`) и выдача — знак на аккаунте.

```mermaid
sequenceDiagram
    autonumber
    participant K as Клиент
    participant S as DonationsService
    participant R as Ограничения аккаунта
    participant P as PaymentsService
    participant DB as Postgres purchase и account
    participant T as Telegram
    participant Q as Очередь payments
    participant F as PurchaseFulfillment
    participant V as PurchaseRevocation

    K->>S: GET /donations
    S-->>K: stars {min, max, presets, mode} или null; tribute {url, way} или null; supporter
    K->>S: POST /donations/orders {amount}
    S->>R: ensure «Покупки» (закрыто — отказ раньше всего)
    S->>S: сумма целая и в пределах способа, иначе 400 «Некорректная сумма»
    S->>P: shopInvoice(donation, sku donation, цена — сумма, не разовый)
    P->>DB: INSERT purchase pending — новая строка на каждый счёт
    P->>T: createInvoiceLink
    P-->>K: purchaseId, invoiceUrl
    K->>T: окно оплаты
    T->>Q: оплата подтверждена → confirm
    Q->>DB: markPaid: pending → paid, идемпотентно по charge_id
    Q->>F: fulfill(purchase)
    F->>S: fulfill
    S->>DB: UPDATE account SET supporter_at = COALESCE(supporter_at, paid_at)
    Q->>DB: markFulfilled
    opt возврат не по нашей воле или по решению поддержки
        T->>Q: refunded_payment
        Q->>V: revoke(purchase)
        V->>S: revoke
        S->>DB: транзакция: FOR UPDATE по аккаунту, другого оплаченного и не возвращённого доната нет → supporter_at = NULL
    end
```

- **Знак ставится однажды.** `COALESCE(supporter_at, …)` не перезаписывает дату
  первого доната: повтор задания подтверждения и параллельные выдачи безвредны.
  Строка аккаунта блокируется при каждой пометке, поэтому она дожидается
  снятия знака, а не проходит мимо него.
- **Донат не покупка для воронки.** Событие оплаты (`PaymentsHooks.onPaid`)
  несёт вид товара, `FunnelTracker` донат пропускает: донор остаётся «не
  платящим» (`22-analytics-and-metrics.md` §5.4).
- **Знак снимается, только если других донатов нет.** Оплаченные, не
  возвращённые и без заказанного возврата донаты того же аккаунта знак держат;
  обработка возврата повторяется до конца, и повтор отвечает так же.
- **Звёздная часть вида — по условиям.** `stars: null`, если оплата выключена
  стоп-краном `payments.stars`, у площадки нет способа или он не принимает
  игрока, или покупки аккаунту закрыты. Ссылка Tribute от этого не зависит:
  оплата идёт вне игры, знака за неё нет.

### 4.32 Задания «юзернейм бота»: проверка игрока и ночной проход (этап 4, реализована серверная часть)

Игрок вписывает юзернейм бота игры в имя на площадке и, отдельно, в bio
(Р110, `35-stage4-plan.md`, `tasks/T-0162`); сервер проверяет и платит за
игровые сутки. Площадку домен знает только через порт `BotMentions`
(`platforms/ports/bot-mention.ts`): у Telegram это `getChat`, текст имени и bio
из адаптера не выходит. Функция выключена, пока в панели не включён
`bot-mention.enabled` и не назначена награда виду.

```mermaid
sequenceDiagram
    autonumber
    participant K as Клиент
    participant S as BotMentionService
    participant W as BotMentionSweepService
    participant J as Планировщик BullMQ, раз в 5 минут
    participant R as Redis
    participant DB as Postgres bot_mention_task
    participant P as Порт BotMentions
    participant T as Bot API getChat
    participant L as Кошелёк

    K->>S: POST /bot-mention/:kind/check, тела нет
    S->>DB: ensure — задание начато (ON CONFLICT DO NOTHING)
    alt сутки уже награждены
        S-->>K: done_today, площадка не спрашивается
    else пауза площадки жива (bot-mention:pause)
        S-->>K: retry, площадка не спрашивается
    else
        S->>P: check(id игрока, [вид])
        P->>T: getChat
        T-->>P: имя и bio
        P-->>S: checked / retry / unavailable — без текстов
        opt present
            S->>L: grant по ресурсам, ключ bot-mention:аккаунт:вид:сутки:ресурс
            S->>DB: rewardDay — один UPDATE: серия, сутки, отметка проверки
        end
        opt absent, hidden, unavailable
            S->>DB: markChecked — только отметка, награды нет
        end
        S-->>K: outcome, credited, view
    end

    J->>W: run()
    W->>R: SET bot-mention:sweep:lock NX PX 600000
    W->>R: PTTL bot-mention:pause — пауза жива, проход пуст
    W->>DB: due(площадка, сутки, виды с наградой, floor(rate × 240 / 2))
    loop по одному аккаунту, пауза ceil(1000 / (rate / 2))
        W->>P: check(id, оба вида одним вызовом)
        P-->>W: checked / retry / unavailable
        alt retry
            W->>R: SET bot-mention:pause PX afterSec — проход оборван
        else checked
            W->>S: settle для каждого вида — как у игрока
            S->>L: grant, тот же ключ
            S->>DB: rewardDay или markChecked
        else unavailable
            W->>DB: markChecked(unavailable) — до следующих суток не ест квоту
        end
    end
    W->>R: снять лок скриптом по токену
```

- **Одна награда за сутки.** Ключ кошелька содержит дату, а `rewardDay` — один
  `UPDATE` с условием `last_day < сутки`: двадцать одновременных проверок дают
  одну запись на ресурс и один рост серии. Сначала кошелёк, потом отметка —
  сбой между ними лечится повторной проверкой по тому же ключу.
- **Серия.** Растёт, если прошлая награда — за вчера, иначе начинается заново;
  размер награды от серии не зависит. Убравший юзернейм не теряет
  полученного и не платит штрафа: награды за сутки просто нет. Закрытое и
  пустое bio порт не различает — исход `hidden`, награды нет.
- **Половина темпа бота.** Пачка и пауза считаются от `ratePerSec / 2`: вторая
  половина — рассылкам, уведомлениям и проверкам игроков. `retry` площадки
  обрывает проход и ставит общую паузу — ручная проверка отвечает `retry`, пока
  она жива.
- **Сутки — на момент ответа площадки.** Проход идёт минуты и может пересечь
  полночь по Москве: аккаунт, проверенный после неё, получает награду за новые
  сутки, а выбор очереди идёт по суткам начала прохода.
- **Две реплики.** Лок прохода не пускает вторую; токен в значении не даёт
  снять чужой лок, срок 10 минут — страховка от упавшего процесса.

### 4.33 Перечистка ников из панели: предпросмотр, запуск, остановка (этап 4, реализовано)

Правило фильтра имён (Р168, `tasks/T-0338`) действует на новых входах сразу, а
старые ники остаются прежними, пока игрок не зайдёт. Перечистка применяет
правила ко всем разом (`tasks/T-0339`). Предпросмотр — тот же проход в режиме
«сухой прогон», поэтому число «затронет N» равно тому, что изменит запуск;
запуск открыт только после готового предпросмотра не старше часа при тех же
правилах.

```mermaid
sequenceDiagram
  participant P as Панель
  participant A as API (names.edit)
  participant R as Redis
  participant Q as Очередь BullMQ
  participant W as Воркер
  participant D as Postgres
  P->>A: POST /name-rules/reclean/preview
  A->>R: замок SET NX PX 120000
  A->>R: состояние queued, подпись правил
  A->>Q: задание (runId, режим, токен замка)
  W->>D: cleanAll, сухой прогон, пачки по 500
  W->>R: ход: проверено, затронет; продление замка; пауза 100 мс
  W->>R: состояние done, замок снят
  P->>A: GET /name-rules/reclean (опрос раз в 2 с)
  P->>A: POST /name-rules/reclean/run (previewRunId)
  A->>R: проверка: предпросмотр готов, не старше часа, подпись та же
  A->>D: аудит names.reclean.start
  A->>Q: задание режима run
  W->>D: cleanAll с записью: условный UPDATE, закреплённые не трогаются
  W->>R: состояние done или stopped
  W->>D: аудит names.reclean.finish
```

- **Один проход на сервер.** Замок в Redis с токеном: второй запуск получает
  конфликт, чужой замок не продлевается и не снимается, упавший процесс отпускает
  его сам через 120 с, а панель показывает такой проход как прерванный.
- **Подпись правил.** Предпросмотр и запуск считают её по набору из базы, не из
  кэша; изменились правила — запуск отказывает, а проход, заметивший это,
  заканчивается ошибкой и ничего не пишет.
- **Запись условная.** Строка меняется, только если ник и исходник те же, что
  прочитаны, и ник не закреплён: вошедший посреди прохода игрок попадает в
  «пропущено», а не получает стёртое назад.
- **Остановка.** Флаг в Redis проверяется перед каждой пачкой; проход
  заканчивается набранным.

---

### 4.33 Проверка черновика контента в sim-worker (этап 4, реализовано)

Редактор баланса (`19-content-admin.md` §4.3, Р160) прогоняет черновик ботом
калибровки до того, как его увидят игроки. Собранный бэкенд исходники
`core-game` не импортирует (Р15), поэтому прогон идёт в отдельном процессе со
своей сборкой движка. Задание ставит сервер (`POST /admin/content/drafts/:id/check`,
`tasks/T-0303`), итог он читает при опросе `GET /admin/content/checks/:id`:
статус и отчёт лежат в `content_check`, повтор того же снимка отдаёт прошлый
отчёт без нового задания, а проверка, которую воркер не взял за 15 минут,
становится `failed`.

```mermaid
sequenceDiagram
    autonumber
    participant P as Панель администратора
    participant S as Сервер (T-0303)
    participant R as Redis, очередь content-check
    participant W as sim-worker
    participant E as Движок и бот (внутри сборки)
    participant M as Prometheus

    S->>R: черновик и база, снимки до 2 МБ, ждущих меньше пяти (content_check: queued)
    Note over S,R: шестое ждущее — отказ «Проверка уже идёт, дождитесь»
    R->>W: задание {checkId, snapshot, baseSnapshot, scenarios, seeds}, конкурентность 1
    W->>W: размер, затем схема снимка (черновик и база)
    alt снимок не по схеме
        W-->>R: {schemaProblems, contentProblems: [], report: null}
    else схема в порядке
        W->>W: findContentProblems(черновик)
        loop сценарий, затем зёрна 1…N
            W->>E: simulateBalanceRun на черновике
            W->>E: то же на базе (прогоны базы — из кэша; черновик = база — один раз)
            W->>W: отдать управление циклу событий, проверить предел 120 с
        end
        W-->>R: {schemaProblems: [], contentProblems, report: медианы, дельты, коридоры, timeout}
    end
    P->>S: опрос GET /checks/:id
    S->>R: состояние задания, результат в returnvalue
    M->>W: GET /metrics: sim_jobs_total{queue,outcome}, sim_job_seconds{queue}
```

- **Прогон один на процесс.** Конкурентность 1: бот занимает процессор целиком,
  а между прогонами воркер отдаёт управление циклу событий — иначе очередь
  сочла бы задание зависшим и отдала бы его второй раз (блокировка — минута).
- **Предел 120 с** проверяется перед каждым прогоном; вышел — `timeout: true`,
  посчитанные сценарии остаются, остальные помечены `skipped`.
- **Отчёт по умолчанию — свод калибровки:** те же сценарии, зёрна и функции, что у
  `pnpm balance:sim`; черновик и база сравниваются по медианам и по коридорам
  `balance-targets` своего снимка.

### 4.34 Напоминания бота: проход, лента, очередь, бот (этап 4, реализовано)

Включается ключом `reminders.enabled` (по умолчанию выключен). Проход идёт
раз в 10 минут; лента и очередь дубля уже работают для заявок и подарков —
напоминания лишь новые виды в них (`35-stage4-plan.md` WP28, `tasks/T-0128`).

```mermaid
sequenceDiagram
    participant S as RemindersScanner<br/>(каждая реплика)
    participant R as Redis
    participant P as Postgres
    participant N as notifications<br/>(лента)
    participant Q as notifications-bot<br/>(очередь BullMQ)
    participant T as Telegram
    participant U as Игрок

    S->>R: SET reminders:scan:lock NX PX (токен)
    alt лок у другой реплики
        R-->>S: nil — проход пропущен
    else лок взят
        S->>R: метка отчёта reminders:report:день NX (после 00:10 по Москве)
        S->>S: тихий час или нет сезона — на этом всё, снимок не трогаем
        S->>R: снимок reminders:snap:сезон:сложность, ZREVRANGE таблицы недели
        S->>P: reachable(обогнанные): без бана, can_message
        S->>P: closingPage / dailyPage — страница по account_id, не больше 500
        S->>R: EXISTS bot-notify:аккаунт:reminder — конвейером на всех
        S->>S: chooseKind — один вид на игрока по приоритету
        S->>N: notify(вид, dedupeKey) — повтор строки не заводит
        N-->>Q: onCreated: задание, jobId = id уведомления
        S->>R: курсоры и новый снимок — после записи строк
        S->>R: DEL лок только своим токеном
    end
    Q->>Q: включатель, тихие часы, аккаунт, can_message, bot.reminders
    Q->>R: SET bot-notify:аккаунт:reminder NX EX (окно потолка)
    Q->>T: sendMessage: текст, «Открыть игру» и «Не напоминать» (rm:off)
    T-->>U: сообщение
    U->>T: нажал «Не напоминать»
    T->>S: callback_query rm:off (через BotRouter) → bot.reminders = false
```

- **Одно напоминание на игрока в окно.** Планировщик выбирает один вид и не
  заводит строку там, где окно занято, а отправитель держит окно второй раз
  (`SET NX`): две реплики, перезапуск и застрявшее задание второго сообщения
  не дадут. Окно — `reminders.min-gap-hours`, скользящее.
- **Тихие часы** проверяются дважды: проход в тихий час ничего не читает и снимок
  не двигает (обгон за ночь виден утром), а задание, застрявшее до 21:00, в
  21:05 не уходит и окно не занимает.
- **Курсор двигается после записи.** Упавший проход повторит страницу; ключ
  события (`daily_reward_ready:день`, `season_closing:сезон`,
  `season_overtaken:сезон:день`) не даст второй строки ленты.

### 4.35 Пролог: запись, награда один раз, закрытые разделы (этап 4, реализована серверная часть)

```mermaid
sequenceDiagram
    autonumber
    participant C as Клиент
    participant R as RunsService
    participant G as PrologueService
    participant W as wallet
    participant P as Postgres
    participant D as DailyService / TasksService

    C->>R: POST /runs { mode: prologue, difficultyId: easy, prologue: { won } }
    R->>G: admit(mode, difficulty)
    G->>P: account.prologue_done_at
    alt сложность не easy
        G-->>C: 400 run_invalid
    else признак уже стоит
        G-->>R: endless: обычный забег без наград пролога
    else признак пуст
        G-->>R: prologue
    end
    R->>R: вердикт антифрода; рейтинг и задания пролог не двигает
    opt режим prologue, won = true, вердикт не rejected, секунда победы ≈ длине забега, длина ≥ 160 с
        R->>G: settle(accountId)
        G->>W: grant монеты, ключ prologue:accountId
        G->>W: grant самоцветы, ключ prologue:accountId:gems
        G->>P: UPDATE account SET prologue_done_at = now() WHERE prologue_done_at IS NULL
    end
    R->>P: запись забега с mode
    C->>D: POST /daily/claim, POST /tasks/:id/claim
    D->>P: account.prologue_done_at
    alt признак пуст
        D-->>C: 409 prologue_required
    else
        D-->>C: обычный ответ
    end
```

- **Награда — один раз на аккаунт.** Ключ начисления собран из аккаунта, а не
  забега: два запроса разом и два разных забега-пролога дают одну строку
  журнала на ресурс. Начисление идёт раньше отметки: упали посередине — повтор
  итога пройдёт путь целиком, а кошелёк узнает ключ и не удвоит.
- **Победа — по `prologue.won`, а не по исходу.** Клиент присылает победу как
  `abandoned` с этим итогом (`deathCause = null`); отклонённый антифродом забег
  не засчитывается. Правдоподобие: `|prologue.sec − survivalSec| ≤ 1` и
  `survivalSec` не короче пролога (160 с — приход Стража); иначе забег записан
  без награды и признака. После сбоя записи (признак уже стоит) повтор итога
  пишется как `endless`.
- **Старые аккаунты пролог не проходят.** Миграция ставит признак всем, у кого
  есть хоть один забег: разделы открыты сразу.
- **Закрыты два раздела:** награда дня и забор задания. Список заданий
  отдаётся как обычно — оболочка его просто не показывает.

### 4.36 Отписка от канала после награды: окно, перепроверка, списание (этап 4, реализовано)

Награда за подписку на канал выдаётся один раз и дальше стоила бы игроку
ничего: подписался, забрал, отписался. Р115 (`35-stage4-plan.md`,
`tasks/T-0178`) держит награду неделю: сервер перепроверяет подписку и
списывает награду отписавшемуся. Площадку домен знает только через порт
`ChannelMemberships` (`platforms/ports/channel-membership.ts`). Окно заводится
только для канала своей площадки игрока (Telegram): каналы MAX и VK проверяет бот
той площадки по id игрока там, а окно знает лишь id своей площадки, поэтому
перепроверки отписки у чужих каналов нет и штрафа нет.

```mermaid
sequenceDiagram
    autonumber
    participant K as Клиент
    participant T as TasksService
    participant W as ChannelWatchService
    participant J as Планировщик BullMQ, раз в 5 минут
    participant DB as Postgres task_channel_watch
    participant P as Порт ChannelMemberships
    participant L as Кошелёк
    participant R as Ограничения
    participant N as Лента уведомлений

    K->>T: POST /tasks/:id/claim — награда за подписку
    T->>L: grant, ключ task:аккаунт:задание:срок:ресурс
    T->>DB: markClaimed — условная отметка «забрано»
    opt отметка встала у этого запроса, kind = channel
        T->>W: start(аккаунт, задание, срок, момент забора)
        W->>DB: INSERT окно (watch_until = забор + 7 суток), ON CONFLICT DO NOTHING
    end
    Note over T,W: сбой постановки окна награду не отменяет: строка channel_watch_not_started

    J->>W: tick(now)
    W->>DB: due(now, 200) — watching с наступившим next_check_at
    W->>DB: каталог заданий — один запрос на проход
    loop по одной паре «игрок + задание», без параллели
        W->>P: isMember(канал, игрок) с потолком 5 секунд
        alt состоит
            W->>DB: окна на исходе — kept, остальные — postpone на 6 часов
        else нет ответа: сбой, таймаут, ошибка настройки
            W->>DB: postpone; через сутки после конца окна — expired, штрафа нет
        else не состоит
            W->>DB: withPairLock — pg_try_advisory_xact_lock(пара), занято — пропуск до следующего прохода
            W->>DB: openOf — все открытые окна пары, lastEventNo + 1
            loop каждое окно и ресурс награды
                W->>L: revokeUpTo(ключ награды, ключ отзыва taskrevoke:…), причина task_revoke
            end
            opt событие № 2 и дальше
                W->>R: imposeBySystemFor(partner_tasks, task_unsubscribe, 30 суток)
            end
            W->>N: deliver task_unsubscribed, ключ события task_unsubscribed:аккаунт:задание:№
            W->>DB: markPenalized — последним, state = penalized, event_no, revoked
        end
    end
```

- **Одно событие на пару.** Ежедневная подписка, забранная несколько дней
  подряд, даёт несколько окон; одна отписка списывает награды всех открытых
  окон разом и считается одним нарушением. Закрытие партнёрских заданий —
  со второго события пары, а не со второго окна: иначе отписавшийся один раз
  получил бы «повтор».
- **Не ниже нуля.** `revokeUpTo` забирает не больше записи награды и не больше
  баланса; потраченное не возвращается, и об этом уведомление говорит словами
  «награда уже потрачена». Очки пасса не списываются.
- **Нет ответа — нет штрафа.** Недоступность площадки, таймаут и ошибка
  настройки канала откладывают окно; окно, на которое площадка так и не
  ответила, закрывается `expired` через сутки после конца.
- **Оборванный проход.** Списание держится на ключе отзыва, уведомление — на
  ключе события, закрытие не ослабляет действующее, а `markPenalized` идёт
  последним и пишет только окна в `watching`. Повтор доделывает событие: номер
  тот же, списано один раз, уведомление одно.
- **Две реплики.** Планировщик с постоянным id выпускает одно задание на
  тик; от двойной работы на одной паре защищает ещё и замок пары. Площадку под
  замком и внутри транзакции не спрашивают (`15-engineering-standards.md` §4.2).

### 4.37 Связь аккаунта с MAX и VK: код, бот, проверка подписки (этап 4, реализовано: MAX — T-0379, VK — T-0378)

Игрок Telegram берёт задание «подпишитесь на канал MAX» (Р188,
`35-stage4-plan.md`, `tasks/T-0377`). Сервер проверит подписку, только если
знает, кто этот игрок на MAX: бот площадки связывает его id с игровым аккаунтом
по одноразовому коду. Боты — сообщество VK (T-0378, схема вебхука — §4.39) и MAX (T-0379, поток бота — §4.38); здесь —
то, что они вызывают. Пока бот площадки не подключён, её каналы не видны никому,
кроме игроков самой площадки.

```mermaid
sequenceDiagram
    autonumber
    participant K as Клиент
    participant T as TasksService
    participant I as ExternalIdentityService
    participant R as Redis
    participant B as Бот площадки (MAX — §4.38, VK — §4.39)
    participant P as Postgres external_identity
    participant M as Порт ChannelMemberships

    K->>T: POST /tasks/:id/link
    T->>T: канал не своей площадки, площадка подключена (стартер и проверка подписки)
    T->>I: startLink(аккаунт, площадка)
    I->>R: лимит 10 кодов в час на аккаунт
    I->>R: SET ext-link:код {аккаунт, площадка} EX 1800 NX
    I-->>K: ссылка на бота с кодом
    K->>B: открывает бота, жмёт «Начать»
    B->>I: consume(площадка, код, id игрока на площадке)
    I->>R: GETDEL ext-link:код
    alt кода нет, он чужой площадки или аккаунта больше нет
        I-->>B: expired
    else код принят
        I->>P: INSERT … ON CONFLICT DO NOTHING
        I-->>B: linked, already или taken
        I->>I: событие external_account_linked (кроме expired)
    end
    B-->>K: «Готово» и ссылка на канал
    K->>T: POST /tasks/:id/claim («Проверить»)
    T->>I: externalId(аккаунт, площадка)
    alt связи нет
        T-->>K: 409 task_link_required
    else связь есть
        T->>M: isMember(канал, id игрока на площадке)
        alt не подписан
            T-->>K: 409 task_not_joined
        else подписан
            T-->>K: награда
        end
    end
```

- **Код одноразовый.** 16 знаков из `A–Z a–z 0–9`, живёт 30 минут, забирается
  `GETDEL`: два бота с одним кодом получат значение ровно один раз. Код,
  выданный для одной площадки, не применить на другой — он сгорает.
- **Выдача ограничена.** Не больше 10 кодов в час на аккаунт; пока бот площадки
  не настроен, ссылка не выдаётся (`503 link_unavailable`) и лимит не
  расходуется.
- **Связь постоянная.** Один id площадки — один игровой аккаунт, у аккаунта на
  площадке одна связь: повтор той же пары — `already`, чужой id или вторая
  связь — `taken`, прежняя цела. Параллельные коды это не ломают: пару держит
  уникальный индекс, а не проверка до записи.
- **Видимость.** Канал другой площадки виден игроку, только если у площадки
  есть и проверка подписки (`ChannelMemberships`), и ссылка на бота
  (`ExternalLinkStarters`, `startUrl` не `null`). Задания каналов своей
  площадки работают как раньше.

### 4.38 Бот MAX: подписка вебхука, очередь событий, ответ игроку (этап 4, реализовано)

Бот MAX служит росту канала и игру не портирует (Р188, `tasks/T-0379`). Он
принимает от MAX одно событие — `bot_started` со ссылки с кодом, — связывает
аккаунты (§4.37) и отвечает игроку ссылкой на канал. Включается ключом: пока в
«Ключах интеграций» нет ключа бота и секрета вебхука, вебхук отвечает 404.

```mermaid
sequenceDiagram
    autonumber
    participant S as MaxSubscriptionService
    participant X as Bot API MAX
    participant I as Игрок в MAX
    participant W as MaxWebhookController
    participant Q as Redis, очередь max-updates
    participant H as MaxUpdatesWorker
    participant E as ExternalIdentityService
    participant T as Репозиторий заданий

    Note over S,X: при старте и раз в минуту, если есть ключ, секрет и https-адрес API
    S->>X: GET /subscriptions
    alt подписки на адрес вебхука с bot_started нет, либо сменился ключ или секрет
        S->>X: POST /subscriptions — адрес, тип bot_started, секрет
    end

    I->>X: открывает max.ru/бот?start=код и жмёт «Начать»
    X->>W: POST /api/v1/max/webhook, заголовок X-Max-Bot-Api-Secret
    alt нет ключа бота или секрета
        W-->>X: 404
    else секрет не совпал (постоянное время, до разбора тела)
        W-->>X: 401
    else событие bot_started
        W->>Q: add, id задания — игрок, время события и хеш кода
        alt Redis недоступен
            W-->>X: 503, MAX повторит доставку до 10 раз за 8 часов
        else записано, повтор того же события — то же задание
            W-->>X: 200
        end
    else прочие типы событий
        W-->>X: 200 без обработки
    end

    Q->>H: задание bot_started
    alt payload пуст
        H->>X: POST /messages — «открой задание в игре»
    else есть код
        H->>E: consume(max, код, id игрока в MAX)
        alt связь не записалась
            E-->>H: ошибка, задание повторится по расписанию BullMQ
        else linked или already
            H->>T: каталог, адреса включённых заданий-каналов MAX
            H->>X: POST /messages — «Готово!» и до трёх кнопок-ссылок
        else taken или expired
            H->>X: POST /messages — свой текст, без кнопки
        end
    end
```

- **Секрет подписки — единственная защита вебхука.** Неугадываемый путь ею не
  считается. Подчёркивание из секрета, который создаёт панель, заменяется
  дефисом: описание поля у MAX допускает латиницу, цифры и дефис.
- **События не теряются и не дублируются.** Запись в Redis — до ответа 200; у
  события MAX нет идентификатора, поэтому id задания собирается из игрока,
  времени события и хеша кода (сам код в Redis открытым не лежит). Выполненное
  задание помнится сутки: MAX повторяет доставку до 8 часов.
- **Ответ игроку не повторяется.** Код забирается один раз: упавшая отправка —
  только строка лога, а повтор `consume` ответил бы связанному игроку «ссылка
  устарела». Задание повторяется лишь тогда, когда связь не записалась.
- **Подписка на канал** — `GET /chats/{chatId}/members?user_ids=…` ботом —
  администратором канала: пустой ответ — не подписан; сеть, 429 и 5xx — «позже»;
  нет канала, бот не администратор, неверный ключ — ошибка настройки задания.

### 4.39 Сообщество VK как бот: вебхук Callback API, очередь, ответ игроку (этап 4, реализовано)

Игрок Telegram открывает ссылку `https://vk.me/<сообщество>?ref=<код>` из задания
«вступите в сообщество VK» (Р188, `tasks/T-0378`). VK присылает событие в
вебхук сервера; сервер записывает его в очередь и отвечает `ok`, а воркер
связывает VK-id с игровым аккаунтом (§4.37) и отвечает игроку от имени
сообщества. Вступление потом проверяет порт `ChannelMemberships` — `groups.isMember`.

```mermaid
sequenceDiagram
    autonumber
    participant VK as VK (Callback API)
    participant C as VkCallbackController
    participant Q as Redis, очередь vk-events
    participant W as VkUpdatesWorker
    participant I as ExternalIdentityService
    participant A as API VK (vk.api)

    VK->>C: POST /api/v1/vk/callback {type, group_id, secret, event_id, object}
    alt нет ключа сообщества или секрета
        C-->>VK: 404
    else secret не совпал (сверка за постоянное время)
        C-->>VK: 401, тело дальше не разбирается
    else type = confirmation
        alt group_id — своё сообщество
            C-->>VK: строка подтверждения (text/plain)
        else чужое
            C-->>VK: 401
        end
    else type = message_new
        C->>Q: add(jobId = vk-event_id), только from_id и ref
        alt Redis недоступен
            C-->>VK: 503, VK повторит доставку
        else записано (повтор event_id второго задания не заводит)
            C-->>VK: ok (text/plain)
        end
    else прочие типы
        C-->>VK: ok
    end
    Q->>W: задание (до 5 попыток)
    alt в сообщении нет ref
        W->>A: messages.send «открой задание в игре»
    else есть ref
        W->>I: consume(vk, ref, from_id)
        I-->>W: linked, already, taken или expired
        W->>A: messages.send по исходу; при linked и already — ссылка на сообщество и кнопка
    end
```

- **Секрет — единственная защита.** Поле `secret` тела сверяется до разбора; адрес
  вебхука сам по себе не секрет. Ключ сообщества и секрет — «Ключи интеграций»,
  само сообщество — настройка `vk.community`; без ключа и секрета вебхука для
  внешнего мира нет.
- **Сначала очередь, потом `ok`.** Событие записано до ответа, повтор доставки
  отсекает id задания. Ответ VK — текст, а не `{ data }`: так требует Callback API.
- **Только личный диалог.** В беседе, куда сообщество добавили, бот молчит;
  `event_id`, негодный в id задания очереди, не отказ, а событие без отсечения
  повторов. Метрика `vk_callback_total{type,result}` — строкой лога раз в минуту.
- **Ответ игроку — не часть записи связи.** Не ушёл — лог без повтора, потому что
  связь уже записана; упавший `consume` — исключение, очередь повторит задание.
- **Ключ — в теле запроса к API VK**, не в адресе и не в логах. Нет кнопок у
  сообщества (ошибка 912) — то же сообщение уходит без кнопки.

### 4.40 Компенсация за сбой оплаты (этап 4, реализована серверная часть)

Владелец извиняется самоцветами из карточки платежа (Р209, WP53, `tasks/T-0435`):
панель спрашивает предложение, потом начисляет. Окно — T-0438, сообщение игроку —
T-0436 (слушает то же событие поддержки, а о возврате звёзд — событие `onRefundDone`).

```mermaid
sequenceDiagram
    autonumber
    participant P as Панель
    participant C as AdminPaymentCompensationController
    participant S as PurchaseCompensations
    participant D as Postgres (purchase_compensation)
    participant W as WalletService
    participant A as Журнал действий
    participant H as PaymentsHooks
    participant N as PurchaseNotices
    participant F as NotificationsService (лента и бот)

    P->>C: GET admin/payments/:id/compensation
    C->>S: preview(актёр, покупка)
    Note over S: право payments.compensate; эквивалент × множитель, не больше потолка; ручные начисления за 30 суток
    S-->>P: предложение, blockedReason, existing, recentManual

    P->>C: POST admin/payments/:id/compensate {gems, note}
    C->>S: compensate(актёр, покупка, {gems, note})
    S->>S: право → покупка → compensationBlock
    alt нельзя: не записана, донат, тест, своя, уже начислена
        S-->>P: 409 с текстом (своя покупка — 403)
    else строки ещё нет
        S->>S: gems не больше потолка, иначе 400
        S->>D: insert(строка) — занял покупку
        alt exists: другой вызов успел раньше
            S->>D: byPurchase — взять его строку (уже начислена — 409)
        end
    end
    S->>W: grant(gems, payment_compensation, ключ compensation:id)
    alt кошелёк упал
        S-->>P: 503: строка осталась без отметки, нажмите ещё раз
    else начислено или дубль ключа
        W-->>S: баланс
        S->>D: markCredited — updateMany где credited_at пусто
        alt отметку поставил этот вызов
            S->>A: payments.compensate (цель — аккаунт)
            S->>H: emitSupport kind=compensate, gems
            Note over H: поток «Покупки» команде
            H->>N: onSupport (только compensate с самоцветами)
            N->>F: deliver purchase_support:compensated:покупка → лента и дубль в бота
            Note over N,F: сбой ленты — warn purchase_notice_failed, начисление не откатывается
        end
        S-->>P: {gems, balance, repaired}
    end
```

- **Один раз на покупку — ключами в базе, а не проверками в коде.** Строка —
  первичный ключ `purchase_id`, самоцветы — уникальный ключ журнала кошелька.
  Два одновременных нажатия дают одну строку, одну запись кошелька и один рост
  баланса; вторая сторона получает «уже начислена» или доделывает ту же строку.
- **Повтор после сбоя берёт сумму из строки.** Сумма нового запроса
  игнорируется (ни потолок, ни проверка не применяются): решено было одно, и
  начислить надо ровно его.
- **Журнал действий, сообщение команде и строка лога — один раз**, тем
  вызовом, который поставил `credited_at` (условный `UPDATE`).
- **Карточка платежа** получает строку `compensated`, пометку и действие
  `compensate` из источника хронологии (`PaymentFeedSources`), не зная об этом
  модуле; действие пропадает после начисления.
- **Сообщение игроку — извинение с суммой и датой оплаты** (T-0436): строка
  ленты и дубль в бота тем же механизмом, что «Сообщение команды» (ключ игрока
  `bot.teamMessage`, без потолка, тихие часы к нему не применяются). Ключ
  события — действие и покупка, повтор не удваивает ни ленту, ни бота.
- **О возврате звёзд игрок узнаёт так же**, но только когда возврат отмечен
  впервые и причина — `manual` (поддержка) или `undeliverable` (товара нет):
  `PaymentRefunds.refund` после отзыва остатка зовёт `emitRefundDone`, а
  `PurchaseNotices` пишет `purchase_support:refunded:покупка`. Тестовая оплата,
  неиспользованный второй шанс, внешний возврат, лишняя оплата и повтор
  задания сообщений не дают.

### 4.41 Сверка оплат с выпиской площадки (этап 4, реализована: сервер и действия по расхождениям)

Раз в сутки и по кнопке сервер читает выписку звёзд бота с курсора, сравнивает
её с покупками и записывает расхождения (Р209, WP53, `tasks/T-0433`). Действия
команды по расхождению — вторая схема ниже (`tasks/T-0434`), экран — T-0438.

```mermaid
sequenceDiagram
    autonumber
    participant T as Таймер (час) / кнопка панели
    participant R as PaymentReconciler
    participant L as Redis (payments:reconcile:lock)
    participant D as Postgres (сверки, расхождения, покупки)
    participant X as PaymentStatement (порт площадки)
    participant H as PaymentsHooks
    participant N as ReconcileAlertNotifier
    participant C as Поток «Покупки»

    T->>R: tick() / runNow(актёр)
    alt выключатель payments.reconcile выключен
        R-->>T: тишина / 409 «Сверка выключена в настройках»
    end
    R->>L: SET NX PX 15 минут
    alt лок занят
        R-->>T: по расписанию ничего / 409 «Сверка уже идёт — подождите минуту»
    end
    loop по каждой площадке с выпиской
        R->>D: lastFinished(площадка)
        Note over R: по расписанию — только если удачная была больше 23 часов назад
        R->>D: startRun(с позиции: прошлая to_offset минус 100)
        loop страницы по 100, пока страница полная, до 100 страниц
            R->>X: page(offset, 100) — под таймаутом 20 с
            X-->>R: операции, от старых к новым
        end
        R->>D: открытые расхождения, покупки по оплатам, по payload, оплаченные внутри отрезка
        R->>R: compare — три вида, свежее 15 минут не сверяется
        R->>D: insertFound (уникальный ключ: повторная находка — не новая)
        R->>D: resolveMatched — сошедшееся закрывается само
        alt ошибка площадки или базы
            R->>D: finishRun(error, без to_offset): следующая сверка начнёт с того же места
        else дочитали
            R->>D: finishRun(to_offset, счётчики)
            opt есть новые
                R->>H: emitReconcileFound
                H->>N: onReconcileFound
                N->>C: одно сообщение на сверку
            end
        end
    end
    R->>L: снять лок своим токеном
```

- **Курсор — позиция в выписке, а не время.** Выписка идёт от старых к новым,
  позиции не сдвигаются; сверка начинает с `to_offset` прошлой удачной минус 100
  (запас на границе). Сверка с ошибкой курсор не двигает.
- **Одна сверка на все реплики** — лок Redis; срок проверяется под локом, а
  чтение останавливается за 20 секунд до его конца, чтобы сверка не пережила лок.
- **«Записано, но нет в выписке»** ищется только внутри прочитанного отрезка:
  от первой операции плюс 30 минут до последней. Покупка, оплата которой
  записана повтором много позже самой оплаты, может дать ложное расхождение —
  его закрывает «Разобрано» (T-0434, схема ниже).
- **Само закрывается**, если при следующей сверке условие пропало: оплата
  записалась, возврат отмечен, оплата нашлась в выписке (`resolution = matched`).

Действия команды по расхождению (Р209, `tasks/T-0434`): «Повторить учёт»,
«Вернуть звёзды», «Разобрано». «Повторить учёт» в карточке платежа без
брошенных заданий идёт сюда же — по открытому расхождению покупки.

```mermaid
sequenceDiagram
    autonumber
    participant P as Панель / карточка платежа
    participant A as PaymentDiscrepancies
    participant D as Postgres (расхождения)
    participant Q as PaymentsQueue
    participant W as Воркер очереди оплаты
    participant J as Журнал, PaymentsHooks

    P->>A: retry | refund | dismiss (расхождение, причина)
    A->>A: payments.support, расхождение есть, не закрыто, не своя оплата
    A->>A: действие доступно по виду (409 с текстом, что делать)
    A->>D: claim: UPDATE … WHERE resolved_at IS NULL
    alt занял не этот вызов (двойное нажатие)
        A-->>P: 409 «Расхождение уже разобрано», задания нет
    else занял
        alt «Повторить учёт», списано но не записано
            A->>Q: replay(confirm по выписке, at = время операции площадки)
        else «Повторить учёт», возврат не у нас
            A->>Q: replay(refunded по выписке, at = время операции площадки)
        else «Вернуть звёзды»
            A->>Q: dispatchRefunds(возврат без покупки, причина manual)
        end
        Q->>W: задание с jobId «вид-отпечаток-reconcile»
        Note over W: запись идемпотентна по оплате, выдача — по ключу покупки;<br/>неизвестный счёт вернёт звёзды сам (unmatched)
        A->>J: payments.discrepancy.* в журнал, сообщение команде при найденной покупке
        A-->>P: расхождение после действия
    end
```

- **Занять раньше, чем действовать.** Условное обновление — единственный
  арбитр гонки: двойное нажатие даёт одно задание и одну запись в журнал.
  Метка `reconcile` в `jobId` нужна, чтобы BullMQ не отбросил второе задание
  той же оплаты: прежнее могло остаться выполненным или брошенным.
- **Время оплаты — время операции площадки**, а не время повтора: по нему
  считаются холд и срок VIP. Подтверждение от бота несёт время прихода
  обновления, поэтому и повтор брошенного задания пишет оплату временем оплаты.
- **«Разобрано»** ничего не записывает и не возвращает, сообщения команде не
  шлёт; доступно у всех трёх видов. «Вернуть звёзды» — только у «списано, но не
  записано»: у записанной оплаты возврат — в карточке платежа.

### 4.42 Правка цены заявкой с подтверждением второго участника (этап 4, реализовано)

Цена товара — каталог в коде, правка команды ложится поверх него (`19-content-admin.md`
§6, `29-admin-panel.md` §5.8, `tasks/T-0309`). Предлагает один, подтверждает другой.

```mermaid
sequenceDiagram
    autonumber
    participant A as Автор (панель)
    participant C as AdminChangeRequestsController
    participant S as ChangeRequestsService
    participant K as SkuPriceKind
    participant D as Postgres (change_request, shop_sku_override)
    participant N as Лента и чат админов
    participant B as Второй участник (панель)
    participant V as ShopService (витрина и счета)
    participant J as Журнал действий

    A->>C: POST admin/change-requests {kind, target, after, reason}
    C->>S: propose(актёр, тело)
    Note over S: право sku.price.edit, схема тела, причина до 200 знаков
    S->>D: транзакция под блокировкой пары вид+цель
    S->>K: prepare — было из каталога с действующей правкой, схема товара
    alt не по схеме: цена 0, лишнее поле, ничего не меняется
        K-->>A: 422 change_request_value_invalid
    else
        S->>D: прежняя живая заявка → superseded или expired, новая → pending
        S->>J: change_request.create
        S->>N: строка ленты участникам с правом, кроме автора, и сообщение в общий чат
        S-->>A: 201 заявка
    end

    B->>C: POST admin/change-requests/:id/approve
    C->>S: approve(актёр, заявка)
    alt решает автор
        S-->>B: 403 change_request_own
    else
        S->>D: транзакция под блокировкой цели, заявка уже не pending → 409 closed
        alt прошло 72 часа
            S->>D: заявка → expired
            S-->>B: 409 change_request_expired
        else
            S->>K: current — цель всё ещё равна было
            alt цель изменилась
                S->>D: заявка → superseded
                S-->>B: 409 change_request_stale
            else
                S->>D: заявка → approved, upsert shop_sku_override, одной транзакцией
                S->>J: change_request.approve и change_request.apply
                S->>V: сбросить кэш правок реплики
                S-->>B: 201 заявка approved
            end
        end
    end

    Note over V,D: покупка до правки остаётся по цене счёта, новые счета и витрина берут новую
```

- **Блокировка — на пару «вид + цель».** Две заявки на один товар и два подтверждения
  одной заявки выстраиваются в очередь; частичный уникальный индекс держит «одна
  живая заявка на цель» и под гонкой.
- **Закрывается заявка до записи правки**, обе — в одной транзакции: проход срока
  (`expired`) не может опередить применение, а упавшая запись откатывает и заявку.
- **Правка и каталог.** Витрина, счёт и выдача берут товар из `ShopOverrides`:
  каталог в коде плюс правка, итог проходит `shopSkuSchema`; битая правка
  пропускается с записью в лог. Кэш реплики — 10 секунд.
- **Уведомление не блокирует решение:** сбой ленты или чата — предупреждение в логе,
  заявка уже записана.

### 4.43 Повтор забега в sim-worker (этап 4, реализованы воркер и сервер)

Сервер перепроверяет забеги: обязательные — верх досок, высокие дивизионы, редкая
добыча, Страж; остальные выборкой (`35-stage4-plan.md` WP5, `tasks/T-0319`). Повтор —
вторая работа `sim-worker` (Р15) рядом с проверкой черновика (§4.33): тот же движок,
та же функция `replayRecording`, что у `pnpm replay`, но по заданию очереди `replay`
(`tasks/T-0318`, `28-diagnostics.md` §3.4). Воркер ничего не решает: он отдаёт исход,
а что с ним делать, определяет сервер.

```mermaid
sequenceDiagram
    autonumber
    participant S as Сервер (T-0319)
    participant R as Redis, очередь replay
    participant W as sim-worker
    participant G as Затвор процесса
    participant C as Воркер проверок content-check
    participant E as Движок (replaySteps)
    participant M as Prometheus

    S->>R: задание {runId, proof, contentSnapshot | null, claimed}, приоритет — по важности забега
    R->>W: задание, конкурентность 1
    W->>G: встать в полосу replay
    Note over G,C: затвор общий с воркером проверок: тяжёлое идёт по одной,<br/>из ждущих первой — проверка контента, ждёт человек в панели
    G-->>W: затвор у повтора
    W->>W: запись по схеме, сверка неповторимости, контент: снимок — схема, 2 МБ, хэш = contentHash записи
    alt запись не по схеме
        W-->>R: {verdict: broken, reason}
    else запись обрезана
        W-->>R: {verdict: not_replayable}
    else снимка нет и хэш чужой, или снимок не сошёлся с хэшем
        W-->>R: {verdict: content_mismatch}, повтор не стартует
    else можно повторять
        loop части по 600 шагов
            W->>E: повтор: директор спавна и шаг мира на каждый код лога, выборы и вторые шансы на своих тиках
            E-->>W: свёртки по пути сверены, остановка
            W->>W: предел 60 с от начала повтора, отдать цикл событий
        end
        alt предел вышел
            W-->>R: {verdict: timeout}
        else повтор закончен
            W->>W: итог повтора против заявленного клиентом
            W-->>R: {verdict: match | mismatch, divergedTick, replayed, reason}
        end
    end
    W->>G: отпустить затвор
    W->>M: sim_jobs_total{queue=replay, outcome=вердикт}, sim_job_seconds{queue=replay}
    S->>R: проход раз в минуту читает выполненные и упавшие задания, закрывает исход в строке забега
```

Сервер (`tasks/T-0319`) решает, что повторять, и закрывает исход:

```mermaid
sequenceDiagram
    autonumber
    participant G as Приём забега (RunsHooks)
    participant S as RunReplayService
    participant DB as Postgres, run
    participant P as Приём записи (run_proof)
    participant Q as Redis, очередь replay
    participant W as sim-worker
    participant J as Проход раз в минуту
    participant A as Разбор в панели

    G->>S: забег записан
    S->>S: нужен ли повтор (первая сотня, рубин и золото, добыча, Страж, выборка по хэшу runId)
    S->>DB: replay_verdict = pending, replay_required (условное обновление)
    P->>S: запись принята (в любом порядке с решением)
    S->>DB: занять постановку: replay_queued_at, номер попытки
    S->>Q: задание replay-забег-попытка, приоритет по важности
    Q->>W: повтор
    W-->>Q: исход тем же заданием
    J->>Q: выполненные и упавшие задания
    J->>DB: закрыть исход одной транзакцией, только если ждёт эта попытка
    alt разошёлся, ключ replay.mismatch-verdict = observe (умолчание)
        DB-->>DB: исход и тик записаны, запись 180 дней; вердикт, причины и рейтинг прежние
    else разошёлся, ключ suspicious или rejected
        DB-->>DB: вердикт строже прежнего, причина replay_mismatch (один раз), ranked = false, запись 180 дней
        J->>S: доски и таблица недели — по базе
    else совпал
        DB-->>DB: вердикт прежний, запись обязательного забега 180 дней
    else наша сторона: контент, сбой, предел времени
        DB-->>DB: вердикт и рейтинг прежние, предупреждение в лог
    end
    J->>J: событие run_replayed, строка метрики replay_outcome_total
    J->>DB: записи нет 72 часа — no_proof
    J->>Q: задание давно поставлено, а исхода нет — на месте ли оно
    alt пропало (Redis очищен)
        J->>Q: поставить заново под тем же идентификатором, replay_queued_at прежняя
    else воркер молчит 72 часа от первой постановки
        J->>DB: timeout (наша сторона), задание снято с очереди
    end
    A->>S: «Повторить снова» — новая попытка, задание вперёд выборки, строка аудита
```

- **Исход один на задание.** `match` — забег повторился; `mismatch` — повтор разошёлся
  (тик свёртки, выбора или второго шанса) или сошёлся сам, но не с тем, что клиент
  заявил серверу (время, уровень, убийства, контрольная сумма), тика у такого нет;
  `content_mismatch`, `not_replayable`, `broken`, `timeout` — повторить не вышло, это
  не расхождение игрока.
- **Упавшее задание.** Форма самого задания не сошлась (нет `runId` или `claimed`) —
  задание падает, метрика `outcome="error"`; воркер остаётся жив.
- **Один повтор — не дольше минуты**, проверка ждёт идущий повтор не дольше этого же
  срока: начатое не прерывается.

### 4.44 Публикация баланса: «Команде», «Всем», откат, выдача версии клиенту (этап 4, реализовано)

Черновик, прошедший проверку (§4.33), становится версией игры
(`19-content-admin.md` §3 «Публикация и выдача версии», §4.4–§4.5, `tasks/T-0306`).
Версия — неизменяемая строка `content_version`, а то, какая из них в игре у кого,
говорят две строки `content_current`: `team` и `all`. Откат — смена номера в строке.
Клиент (`T-0307`) спрашивает версию по своей схеме, а сам снимок берёт по хэшу.

```mermaid
sequenceDiagram
    autonumber
    participant P as Панель (content.publish)
    participant S as Сервер: ContentPublishService
    participant L as Redis, замок content:publish:lock
    participant D as Postgres
    participant C as Клиент игрока (T-0307)
    participant E as Край: Caddy и CDN

    P->>S: POST /drafts/:id/publish {audience}
    S->>D: черновик, его основа, живая проверка по snapshot_hash этого снимка
    alt проверки нет, она устарела, не зелёная или ключ content.publish-require-check включён и причина есть
        S-->>P: 409 content_check_required, причина в тексте
    else годится (или ключ выключен — аудит помечает checkBypassed)
        S->>L: SET NX PX 30 с, ожидание до 5 с
        S->>D: одна транзакция: версия (хэш уникален — повтор версию не заводит) и указатели team, а для «Всем» ещё и all
        S->>L: снять замок, если токен наш
        S-->>P: {versionNo, created, changed, previousVersionNo}; аудит content.publish
    end
    P->>S: POST /rollback {audience, versionNo}
    S->>D: версия уже бывала в игре у этой аудитории (команде — published_at, «Всем» — released_all_at) → указатель на неё; новой версии нет
    C->>S: GET /content/current?schema=n (токен)
    S->>D: указатели; роль в account_role — аудитория «команда»; версия указателя с schema_version ≤ n, а иначе последняя бывшая у всех (released_all_at)
    S-->>C: {versionNo, hash, url} или null — играть встроенным
    C->>E: GET /content/v/<хэш>.json
    E-->>C: снимок, Cache-Control: public, max-age=31536000, immutable; повтор — 304
```

- **Условия публикации те же, что рельсы панели.** Готовая проверка того же снимка,
  без проблем схемы и контента, симуляция уложилась во время, все посчитанные
  метрики в коридорах. Сервер публикует снимок, прочитанный один раз, — правка
  черновика посреди публикации проверенное не подменит.
- **Целостность держит база.** Хэш версии уникален, указатель — одна строка на
  аудиторию, операции берут строки в одном порядке (`team`, потом `all`); замок
  Redis упорядочивает публикации между репликами, но без него версия всё равно одна.
- **Выкат из кода** (`deploy.yml`, `docs/09` §10) заводит версию `repo` и ставит её
  в игру только там, где текущая версия тоже из кода или её нет; панельную версию
  не затирает.

### 4.45 Картинка у подготовленного сообщения: публикация по адресу и предпросмотр (этап 4, реализована основа)

Основа картинок бота (Р156, `tasks/T-0252`): сцена `common/card/scene.ts`, кэш `file_id`
`common/card/card-cache.ts`, хранилище `common/card/card-store.ts` и модуль `cards`.
«Поделиться» кладёт картинку большим предпросмотром над текстом, потому что фото по
адресу Telegram берёт только JPEG, а наши картинки — PNG; предпросмотр принимает PNG.
Сами картинки сообщений (приглашение, итог забега, сезон) рисуют T-0253–T-0257.

```mermaid
sequenceDiagram
    participant M as Модуль сообщения<br/>(приглашение, итог забега)
    participant Sc as heroScene → renderPng<br/>(Russo One, облик игрока)
    participant P as CardPublisher
    participant R as Redis
    participant TG as Telegram
    participant C as Клиент получателя

    M->>Sc: имя, облик, числа
    Sc-->>M: PNG 1200×675
    M->>P: publish(PNG)
    P->>R: SET card:png:{SHA-256 PNG} EX 30 дней
    P-->>M: https://{PUBLIC_API_URL}/api/v1/cards/{хэш}.png
    M->>TG: savePreparedInlineMessage(текст, кнопка,<br/>link_preview_options{url, prefer_large_media, show_above_text})
    Note over M,TG: адрес не задан или Redis не ответил — publish вернул null,<br/>сообщение уходит текстом, как у площадки без предпросмотра
    C->>TG: игрок выбрал чат в shareMessage
    TG->>R: GET /api/v1/cards/{хэш}.png (через лимит по адресу, 300 в минуту)
    R-->>TG: PNG, Cache-Control public immutable, ETag = хэш
    TG-->>C: сообщение: большая картинка над текстом, кнопка «Играть»
```

- **Адрес не угадывается**: хэш содержимого, ни id игрока, ни имени в нём нет; чужой или
  просроченный хэш — 404, неверный вид имени — 404 без обращения к Redis.
- **Картинка не держит отправку**: хранилище недоступно — сообщение уходит без неё.

## 5. Топология развёртывания

```mermaid
flowchart TB
    subgraph dev["Локальная разработка"]
        DV["Vite dev-серверы<br/>5173 / 5174 / 5175"]
        DA["API :4000"]
        DPG[("Postgres<br/>127.0.0.1:5432")]
        DR[("Redis<br/>127.0.0.1:6379")]
        DSW["sim-worker<br/>метрики 127.0.0.1:4010"]
        DV --> DA
        DA --> DPG
        DA --> DR
        DSW --> DR
    end

    subgraph vps["VPS 2 vCPU / 4 ГБ — только production"]
        CAD["Caddy :80 / :443<br/>единственный вход, TLS через DNS Bunny"]
        STAT["статика по версиям<br/>/srv/rubezh/web/*/current"]
        PAPI["API + воркеры BullMQ<br/>порт не публикуется"]
        PPG[("Postgres")]
        PR[("Redis")]
        PSW["sim-worker (профиль sim-worker)<br/>1 ядро, 768 МБ, только сеть data,<br/>порт метрик не публикуется"]
        FRPS["frps<br/>туннели разработчиков"]
        BAK["backup.sh раз в сутки<br/>дамп → age ключом владельца"]
        SPOOL[("очередь журнала<br/>том wal-spool")]
        PITR["контейнер backup<br/>журнал раз в минуту, база и зеркало<br/>раз в сутки → age двумя ключами"]
        WATCH["backup-watch.sh<br/>раз в 10 минут"]

        CAD --> STAT
        CAD --> PAPI
        CAD --> FRPS
        PAPI --> PPG
        PAPI --> PR
        PSW --> PR
        BAK -.дамп.-> PPG
        PPG -.archive_command.-> SPOOL
        SPOOL --> PITR
        PITR -.базовая копия.-> PPG
        WATCH -.здоровье.-> PITR
    end

    S3[("Bunny Storage, S3<br/>база, журнал, зеркало репозитория<br/>14 дней")]
    GH["GitHub<br/>репозиторий"]

    TGP["tgrasp.ru<br/>прокси Bot API"]
    TG["Telegram Bot API"]
    DEVM["машина разработчика<br/>frpc"]
    PLAYER(("Игрок"))
    OWNER(("Владелец"))

    PLAYER --> CAD
    DEVM -.WebSocket.-> CAD
    PAPI -.long polling и отправка.-> TGP
    TGP --> TG
    BAK -.документ в личку бота.-> TGP
    TG -.бэкап.-> OWNER
    PITR --> S3
    GH -.git clone --mirror.-> PITR
    WATCH -.тревога в чат админов.-> TGP
    OWNER -.восстановление своим ключом.-> S3
```

Порты, смещения staging и правила публикации — `20-env-and-ports.md` §2.

**Прод с 26.09.2026** — свой VPS целиком наш, стек `infra/prod` (`09-ci-cd.md`
§10): свой Caddy в compose, статика каталогами версий, наружу — только Caddy.
Staging появится, когда сервер вырастет (`20-env-and-ports.md` §6); CDN Bunny
встанет перед статикой к публичному лончу. Из российской сети Bot API
недоступен в обе стороны, поэтому бот ходит через прокси `tgrasp.ru` и
забирает обновления long polling'ом, а не вебхуком (`20-env-and-ports.md`
§5.2). Бэкапов два, независимых: дамп владельцу в бота и бэкап на момент
времени в Bunny Storage вне сервера — включается, когда задана зона
(`20-env-and-ports.md` §5.4). Grafana и Prometheus — техническая часть, появляется на этапе 5;
продуктовая аналитика — в админ-панели (`29-admin-panel.md`).
Этапы, на которых эта топология меняется при росте нагрузки, — 
`14-scalability.md` §3.

### 4.34 Лента живых событий: запись забега, кэш, ответ (этап 4, реализована серверная часть)

Лента на главной (Р114, `35-stage4-plan.md`) — витрина настоящих событий за
последние сутки: забег не короче порога и забег, обошедший лидера недели.
События пишет слушатель `RunsHooks.onRecorded`, база не сканируется; игрок на
запрос ходит только в память реплики (`feed/feed.service.ts`).

```mermaid
sequenceDiagram
    autonumber
    participant R as RunsHooks
    participant F as FeedService
    participant S as SeasonSchedule
    participant X as Redis
    participant C as Клиент
    participant P as Postgres
    participant Q as AccountRestrictions

    R->>F: забег записан впервые
    F->>F: рейтинговый, вердикт ok, без читов
    F->>S: сезон на момент finishedAt
    F->>X: Lua: записать, если больше, вернуть прежнее (feed:week-top)
    F->>X: ZADD NX feed:events, убрать старше суток
    C->>F: GET /feed
    alt ответ моложе 30 с
        F-->>C: готовый ответ из памяти реплики
    else пересчёт, один за раз
        F->>X: ZREVRANGEBYSCORE feed:events (до 500)
        F->>Q: скрытые: leaderboard и separate_board
        F->>P: имена выбранных, без заблокированных
        F-->>C: события с именем, без accountId и runId
    end
```

- **Потеря Redis не страшна.** Пропавший ключ — пустая лента, она наполняется
  сама; ошибка пересчёта отдаёт прежний ответ, а без него — пустую ленту.
- **Скрытые игроки** отсеиваются при чтении, а не при записи: ограничение,
  наложенное в течение суток, убирает уже записанные события.
- **Имя не копируется в событие** — переименование видно сразу.
