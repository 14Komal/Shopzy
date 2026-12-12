#!/bin/sh
set -eu
umask 077
set -C
{
    printf 'DB_PASSWORD=%s\n' "$(openssl rand -hex 24)"
    printf 'MYSQL_ROOT_PASSWORD=%s\n' "$(openssl rand -hex 24)"
    printf 'JWT_SECRET=%s\n' "$(openssl rand -hex 48)"
    printf 'DEMO_PASSWORD=%s\n' "$(openssl rand -hex 10)"
} > .env
