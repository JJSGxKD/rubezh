-- Премия займа — стоимость привлечения денег: отдельный расход и часть обязательства кредитору.
-- Для новых займов строки добавляет сборщик операции; здесь заводим системную статью и переносим премии
-- уже проведённых займов в журнал, чтобы сальдо обязательств совпало с остатком «тело + премия».
INSERT INTO "ledger_article" ("article_id", "kind", "name", "system")
VALUES ('loan_premium', 'expense'::"LedgerArticleKind", 'Проценты по займу', TRUE)
ON CONFLICT ("article_id") DO NOTHING;

-- Счёт статьи в каждой валюте, в которой уже есть заём с премией.
INSERT INTO "ledger_account" ("account_id", "type", "currency", "name", "article_id")
SELECT DISTINCT
  'expense.loan_premium.' || l."currency",
  'expense'::"LedgerAccountType",
  l."currency",
  'Проценты по займу, ' || l."currency",
  'loan_premium'
FROM "ledger_loan" l
JOIN "ledger_operation" o ON o."operation_id" = l."operation_id" AND o."status" = 'posted'
WHERE l."premium" > 0
ON CONFLICT ("account_id") DO NOTHING;

-- Историческая премия проводится один раз отдельной проводкой: дебет расхода, кредит обязательства займа.
-- Уже сторнированные займы не получают премию повторно. Уникальный source_key делает миграцию идемпотентной.
WITH "adjustment_period" AS (
  -- Журнал не разрешает новые проводки в закрытый месяц. Корректировку кладём в ближайший незакрытый месяц.
  SELECT months.month_start AS month_start, to_char(months.month_start, 'YYYY-MM')::char(7) AS period
  FROM generate_series(
    date_trunc('month', now() AT TIME ZONE 'UTC'),
    date_trunc('month', now() AT TIME ZONE 'UTC') + interval '120 months',
    interval '1 month'
  ) AS months(month_start)
  WHERE NOT EXISTS (
    SELECT 1 FROM "ledger_period" p
    WHERE p."period" = to_char(months.month_start, 'YYYY-MM') AND p."status" = 'closed'
  )
  ORDER BY months.month_start
  LIMIT 1
),
"legacy_premiums" AS (
  SELECT
    l."loan_id",
    l."account_id",
    l."currency",
    l."premium",
    l."lender",
    o."operation_id",
    o."created_by",
    adjustment."month_start" AT TIME ZONE 'UTC' AS "at",
    adjustment."period"
  FROM "ledger_loan" l
  JOIN "ledger_operation" o ON o."operation_id" = l."operation_id" AND o."status" = 'posted'
  JOIN "ledger_entry" e ON e."source_key" = o."source_key"
  CROSS JOIN "adjustment_period" adjustment
  WHERE l."premium" > 0
    AND NOT EXISTS (SELECT 1 FROM "ledger_entry" r WHERE r."reversal_of" = e."entry_id")
    AND NOT EXISTS (SELECT 1 FROM "ledger_entry" p WHERE p."source_key" = 'loan-premium:' || l."loan_id"::text)
),
"inserted_entries" AS (
  INSERT INTO "ledger_entry" ("entry_id", "source_key", "at", "period", "memo", "meta", "created_by")
  SELECT
    gen_random_uuid(),
    'loan-premium:' || p."loan_id"::text,
    p."at",
    p."period",
    'Премия по займу: ' || p."lender",
    jsonb_build_object('kind', 'loan_premium', 'operation', p."operation_id"::text, 'loan', p."loan_id"::text),
    p."created_by"
  FROM "legacy_premiums" p
  RETURNING "entry_id", "source_key"
)
INSERT INTO "ledger_line" ("line_id", "entry_id", "account_id", "amount")
SELECT gen_random_uuid(), e."entry_id", 'expense.loan_premium.' || p."currency", p."premium"
FROM "inserted_entries" e
JOIN "legacy_premiums" p ON e."source_key" = 'loan-premium:' || p."loan_id"::text
UNION ALL
SELECT gen_random_uuid(), e."entry_id", p."account_id", -p."premium"
FROM "inserted_entries" e
JOIN "legacy_premiums" p ON e."source_key" = 'loan-premium:' || p."loan_id"::text;
