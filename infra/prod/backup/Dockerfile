# Контейнер бэкапов прода (docs/35-stage4-plan.md, Р54; docs/20-env-and-ports.md §5.4):
# отправка журнала Postgres (WAL) в S3, ночная базовая копия, чистка старого
# и зеркало репозитория.
#
# Базовый образ закреплён digest, а пакеты ставятся из ветки Alpine 3.24
# без фиксации patch-релизов: репозиторий Alpine обновляется независимо от
# кода. Жёсткие patch-пины приводили к отказу сборки после удаления старых
# версий пакетов из зеркала. Имя postgresql17-client сохраняет major 17,
# совместимый с сервером Postgres 17.
FROM alpine:3.24@sha256:294b683cb724975bec92580e1e685676bd4b50bda910ddb8c51d4cabeaec77e6

RUN apk add --no-cache \
      age \
      bash \
      coreutils \
      curl \
      git \
      postgresql17-client \
      rclone \
      zstd

COPY backupctl.sh /usr/local/bin/backupctl
# Бит исполняемости из Windows не приходит (CLAUDE.md, «Окружение команды»).
RUN chmod +x /usr/local/bin/backupctl

HEALTHCHECK --interval=60s --timeout=10s --start-period=120s --retries=3 CMD ["backupctl", "health"]
ENTRYPOINT ["backupctl"]
CMD ["loop"]
