-- Eventora local PostgreSQL 18 setup script
-- Run as postgres superuser in psql:
--   psql -h localhost -p 5432 -U postgres -f backend/prisma/setup-local-db.sql
--
-- Prompts interactively for the application role password so no secrets are stored in files.

\prompt 'Enter password for non-superuser role eventora_app: ' app_password

SELECT format(
  'CREATE ROLE eventora_app WITH LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE;',
  :'app_password'
)
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'eventora_app')
\gexec

SELECT format(
  'ALTER ROLE eventora_app WITH PASSWORD %L;',
  :'app_password'
)
\gexec

SELECT 'CREATE DATABASE eventora_dev OWNER eventora_app;'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'eventora_dev')
\gexec

SELECT 'CREATE DATABASE eventora_test OWNER eventora_app;'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'eventora_test')
\gexec

\connect eventora_dev
ALTER SCHEMA public OWNER TO eventora_app;
GRANT ALL PRIVILEGES ON SCHEMA public TO eventora_app;

\connect eventora_test
ALTER SCHEMA public OWNER TO eventora_app;
GRANT ALL PRIVILEGES ON SCHEMA public TO eventora_app;
