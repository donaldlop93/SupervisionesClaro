FROM supabase/postgres:17.6.1.136

COPY supabase/docker/init/roles.sql /docker-entrypoint-initdb.d/init-scripts/99-roles.sql
COPY supabase/docker/init/jwt.sql /docker-entrypoint-initdb.d/init-scripts/99-jwt.sql
COPY supabase/docker/init/privileges.sql /docker-entrypoint-initdb.d/migrations/99-privileges.sql
