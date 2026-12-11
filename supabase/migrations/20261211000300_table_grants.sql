-- Los proyectos nuevos de Supabase ya no conceden permisos de tabla a los roles de la API.
-- El panel (usuario con sesión) lee y escribe las tablas directamente; lo que limita el acceso
-- a los administradores son las políticas RLS de cada tabla. El público (anon) no toca tablas:
-- solo usa las funciones (voter_login, submit_ballot, public_edition...).
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant usage, select on sequences to authenticated;
