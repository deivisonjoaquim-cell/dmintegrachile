-- =============================================================================
-- D&M Integra Chile — Schema Completo PostgreSQL + RLS + Realtime + Storage
-- Execute este script uma única vez no SQL Editor do seu projeto Supabase.
-- Seguro para reexecução (100% idempotente).
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. Tabela de Perfis de Usuário (vinculada ao Supabase Auth)
-- -----------------------------------------------------------------------------
create table if not exists public.user_profiles (
  id text primary key,
  email text not null default '',
  nome text not null default '',
  foto_url text not null default '',
  role text not null default 'cliente' check (role in ('admin', 'consultor', 'assistente', 'cliente')),
  status text not null default 'ativo' check (status in ('ativo', 'pendente', 'inativo')),
  client_id text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_user_profiles_email on public.user_profiles (lower(email));
create index if not exists idx_user_profiles_role on public.user_profiles (role, status);
create index if not exists idx_user_profiles_client_id on public.user_profiles (client_id);

-- -----------------------------------------------------------------------------
-- 2. Funções Auxiliares de RBAC (SECURITY DEFINER para evitar recursão em RLS)
-- -----------------------------------------------------------------------------
create or replace function public.dm_current_uid()
returns text
language sql
stable
as $$
  select coalesce(auth.uid()::text, '');
$$;

create or replace function public.dm_current_email()
returns text
language sql
stable
as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

create or replace function public.dm_is_bootstrapped_admin()
returns boolean
language sql
stable
as $$
  select public.dm_current_email() in ('deivisonjoaquim@gmail.com');
$$;

create or replace function public.dm_current_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select up.role
      from public.user_profiles up
      where up.id = public.dm_current_uid()
        and up.status = 'ativo'
      limit 1
    ),
    case when public.dm_is_bootstrapped_admin() then 'admin' else 'cliente' end
  );
$$;

create or replace function public.dm_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.dm_is_bootstrapped_admin()
    or public.dm_current_role() = 'admin';
$$;

create or replace function public.dm_is_admin_or_consultor()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.dm_is_admin()
    or public.dm_current_role() = 'consultor';
$$;

create or replace function public.dm_is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.dm_is_admin()
    or public.dm_current_role() in ('consultor', 'assistente');
$$;

create or replace function public.dm_current_client_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select up.client_id
  from public.user_profiles up
  where up.id = public.dm_current_uid()
  limit 1;
$$;

create or replace function public.dm_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Configurações Institucionais e Operacionais
-- -----------------------------------------------------------------------------
create table if not exists public.app_configs (
  key text primary key,
  is_public boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 4. Conteúdo Público, Catálogo Legal e Parceiros
-- -----------------------------------------------------------------------------
create table if not exists public.site_content (
  id text primary key,
  secao text not null default '',
  ordem integer not null default 1,
  ativo boolean not null default true,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_site_content_ativo on public.site_content (ativo, ordem);

create table if not exists public.partners (
  id text primary key,
  categoria text not null default '',
  pais text not null default '',
  recomendado_aos_clientes boolean not null default false,
  status_homologacao text not null default 'Em Análise',
  deleted boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_partners_status on public.partners (deleted, status_homologacao);

create table if not exists public.partners_public (
  id text primary key,
  categoria text not null default '',
  pais text not null default '',
  recomendado_aos_clientes boolean not null default true,
  status_homologacao text not null default 'Ativo/Indicado',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.partner_proposals (
  id text primary key,
  status text not null default 'Pendente',
  email text not null default '',
  categoria text not null default '',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_partner_proposals_status on public.partner_proposals (status, created_at desc);

create table if not exists public.legal_sources (
  id text primary key,
  pais text not null default 'Chile',
  status_vigencia text not null default 'Vigente',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.visa_categories (
  id text primary key,
  codigo text not null default '',
  ativo boolean not null default true,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.visa_requirements (
  id text primary key,
  visa_category_id text not null default '',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_visa_requirements_cat on public.visa_requirements (visa_category_id);

-- -----------------------------------------------------------------------------
-- 5. Diagnóstico, Leads e Motor de Regras
-- -----------------------------------------------------------------------------
create table if not exists public.leads (
  id text primary key,
  email text not null default '',
  nome text not null default '',
  whatsapp text not null default '',
  status_funil text not null default 'Novo',
  temperatura text not null default 'Morno',
  session_token text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_leads_email on public.leads (lower(email));
create index if not exists idx_leads_status on public.leads (status_funil, created_at desc);

create table if not exists public.diagnostic_sessions (
  id text primary key,
  lead_id text,
  concluido boolean not null default false,
  expira_em_ms bigint not null default 0,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.diagnostic_rule_versions (
  id text primary key,
  versao text not null default '',
  ativa boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rule_engine_decision_logs (
  id text primary key,
  lead_id text,
  session_token text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 6. Clientes, Dependentes, Casos, Documentos, Prazos e Chat
-- -----------------------------------------------------------------------------
create table if not exists public.clients (
  id text primary key,
  user_id text,
  email text not null default '',
  nome_completo text not null default '',
  portal_liberado boolean not null default false,
  status_acesso_portal text not null default 'Não solicitado',
  arquivado boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_clients_user_id on public.clients (user_id);
create index if not exists idx_clients_email on public.clients (lower(email));

create table if not exists public.dependents (
  id text primary key,
  client_id text not null default '',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_dependents_client on public.dependents (client_id);

create table if not exists public.cases (
  id text primary key,
  client_id text not null default '',
  consultor_id text,
  visa_category_id text,
  etapa_pipeline integer not null default 1,
  status_sermig text not null default '',
  portal_liberado boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_cases_client on public.cases (client_id);

create table if not exists public.case_financials (
  id text primary key,
  case_id text not null default '',
  client_id text not null default '',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_case_financials_case on public.case_financials (case_id);

create table if not exists public.case_documents (
  id text primary key,
  case_id text not null default '',
  client_id text not null default '',
  enviado_por_uid text,
  status text not null default 'Pendente',
  storage_path text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_case_documents_client on public.case_documents (client_id, case_id);

create table if not exists public.tasks (
  id text primary key,
  case_id text,
  client_id text,
  status text not null default 'Pendente',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_tasks_client on public.tasks (client_id, case_id);

create table if not exists public.deadlines (
  id text primary key,
  case_id text,
  client_id text,
  concluido boolean not null default false,
  data_limite text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_deadlines_client on public.deadlines (client_id, case_id);

create table if not exists public.appointments (
  id text primary key,
  case_id text,
  client_id text,
  status text not null default 'Agendado',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.communication_logs (
  id text primary key,
  client_id text,
  case_id text,
  lead_id text,
  canal text not null default 'Sistema',
  origem text,
  remetente_uid text,
  document_id text,
  lida_pela_equipe boolean not null default false,
  lida_pelo_cliente boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_comm_logs_client_canal on public.communication_logs (client_id, canal, created_at);
create index if not exists idx_comm_logs_remetente on public.communication_logs (remetente_uid, canal);

create table if not exists public.viability_assessments (
  id text primary key,
  case_id text not null default '',
  client_id text not null default '',
  liberado_ao_cliente boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_viability_client on public.viability_assessments (client_id, case_id);

-- -----------------------------------------------------------------------------
-- 7. Financeiro, Templates, Contratos e Mídia
-- -----------------------------------------------------------------------------
create table if not exists public.budgets (
  id text primary key,
  client_id text,
  case_id text,
  status text not null default 'Rascunho',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.financial_records (
  id text primary key,
  client_id text,
  case_id text,
  status text not null default 'Pendente',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_financial_records_client on public.financial_records (client_id, case_id);

create table if not exists public.message_templates (
  id text primary key,
  codigo text not null default '',
  canal text not null default 'WhatsApp',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.document_templates (
  id text primary key,
  codigo text not null default '',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.generated_documents (
  id text primary key,
  client_id text not null default '',
  case_id text,
  status text not null default 'Rascunho',
  liberado_ao_cliente boolean not null default false,
  financeiro boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_generated_docs_client on public.generated_documents (client_id, liberado_ao_cliente);

create table if not exists public.media_assets (
  id text primary key,
  categoria text not null default 'geral',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 8. Notificações, Depoimentos, Perfil Privado do Cliente, Backups e Auditoria
-- -----------------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  id text primary key,
  uid text not null default '',
  client_id text not null default '',
  ativo boolean not null default true,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_push_subs_uid on public.push_subscriptions (uid, ativo);

create table if not exists public.client_notifications (
  id text primary key,
  client_id text not null default '',
  case_id text,
  tipo text not null default 'geral',
  lida boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_client_notifications_client on public.client_notifications (client_id, created_at desc);

create table if not exists public.client_testimonials (
  id text primary key,
  aprovado boolean not null default false,
  autorizado boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_identity_documents (
  id text primary key,
  owner_uid text not null default '',
  doc_type text not null default 'outro',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_identity_docs_owner on public.user_identity_documents (owner_uid);

create table if not exists public.client_cost_simulations (
  id text primary key,
  owner_uid text not null default '',
  client_id text,
  city_id text not null default '',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_cost_sims_owner on public.client_cost_simulations (owner_uid);

create table if not exists public.client_backup_snapshots (
  id text primary key,
  status text not null default 'completed',
  pinned boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.client_backup_chunks (
  id text primary key,
  backup_id text not null references public.client_backup_snapshots(id) on delete cascade,
  chunk_index integer not null default 0,
  collection_name text not null default '',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_backup_chunks_parent on public.client_backup_chunks (backup_id, chunk_index);

create table if not exists public.audit_logs (
  id text primary key,
  actor_uid text not null default '',
  entidade text not null default '',
  entidade_id text not null default '',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_audit_logs_created on public.audit_logs (created_at desc);

create table if not exists public.admin_action_logs (
  id text primary key,
  actor_uid text not null default '',
  entidade text not null default '',
  entidade_id text not null default '',
  tipo_operacao text not null default 'update',
  sensivel boolean not null default false,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_admin_action_logs_created on public.admin_action_logs (created_at desc);

-- -----------------------------------------------------------------------------
-- 9. Helper de Ownership do Cliente para Políticas RLS
-- -----------------------------------------------------------------------------
create or replace function public.dm_owns_client(target_client_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    target_client_id is not null
    and target_client_id <> ''
    and (
      target_client_id = public.dm_current_client_id()
      or exists (
        select 1
        from public.clients c
        where c.id = target_client_id
          and (
            c.user_id = public.dm_current_uid()
            or (public.dm_current_email() <> '' and lower(c.email) = public.dm_current_email())
          )
      )
    );
$$;

-- -----------------------------------------------------------------------------
-- 10. Row Level Security (RLS) em TODAS as tabelas
-- -----------------------------------------------------------------------------
do $$
declare
  tbl text;
  all_tables text[] := array[
    'user_profiles', 'app_configs', 'site_content', 'partners', 'partners_public',
    'partner_proposals', 'legal_sources', 'visa_categories', 'visa_requirements',
    'leads', 'diagnostic_sessions', 'diagnostic_rule_versions', 'rule_engine_decision_logs',
    'clients', 'dependents', 'cases', 'case_financials', 'case_documents',
    'tasks', 'deadlines', 'appointments', 'communication_logs', 'viability_assessments',
    'budgets', 'financial_records', 'message_templates', 'document_templates',
    'generated_documents', 'media_assets', 'push_subscriptions', 'client_notifications',
    'client_testimonials', 'user_identity_documents', 'client_cost_simulations',
    'client_backup_snapshots', 'client_backup_chunks', 'audit_logs', 'admin_action_logs'
  ];
begin
  foreach tbl in array all_tables loop
    execute format('alter table public.%I enable row level security;', tbl);
  end loop;
end $$;

-- user_profiles
drop policy if exists "user_profiles_select" on public.user_profiles;
create policy "user_profiles_select" on public.user_profiles
  for select using (id = public.dm_current_uid() or public.dm_is_staff());

drop policy if exists "user_profiles_insert_self" on public.user_profiles;
create policy "user_profiles_insert_self" on public.user_profiles
  for insert with check (
    public.dm_is_admin()
    or (id = public.dm_current_uid() and role = 'cliente')
  );

drop policy if exists "user_profiles_update" on public.user_profiles;
create policy "user_profiles_update" on public.user_profiles
  for update using (public.dm_is_admin() or id = public.dm_current_uid())
  with check (
    public.dm_is_admin()
    or (id = public.dm_current_uid() and role = public.dm_current_role())
  );

drop policy if exists "user_profiles_delete_admin" on public.user_profiles;
create policy "user_profiles_delete_admin" on public.user_profiles
  for delete using (public.dm_is_admin());

-- app_configs
drop policy if exists "app_configs_select" on public.app_configs;
create policy "app_configs_select" on public.app_configs
  for select using (
    is_public = true
    or (key = 'bancario' and public.dm_is_admin())
    or (key <> 'bancario' and public.dm_is_staff())
  );

drop policy if exists "app_configs_write_admin" on public.app_configs;
create policy "app_configs_write_admin" on public.app_configs
  for all using (public.dm_is_admin()) with check (public.dm_is_admin());

-- Public read / Staff write catalog tables
drop policy if exists "site_content_read" on public.site_content;
create policy "site_content_read" on public.site_content
  for select using (ativo = true or public.dm_is_staff());
drop policy if exists "site_content_write" on public.site_content;
create policy "site_content_write" on public.site_content
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "partners_public_read" on public.partners_public;
create policy "partners_public_read" on public.partners_public
  for select using (true);
drop policy if exists "partners_public_write" on public.partners_public;
create policy "partners_public_write" on public.partners_public
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "partners_staff_all" on public.partners;
create policy "partners_staff_all" on public.partners
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "partner_proposals_public_insert" on public.partner_proposals;
create policy "partner_proposals_public_insert" on public.partner_proposals
  for insert with check (true);
drop policy if exists "partner_proposals_staff_all" on public.partner_proposals;
create policy "partner_proposals_staff_all" on public.partner_proposals
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "legal_sources_read" on public.legal_sources;
create policy "legal_sources_read" on public.legal_sources for select using (true);
drop policy if exists "legal_sources_write" on public.legal_sources;
create policy "legal_sources_write" on public.legal_sources
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "visa_categories_read" on public.visa_categories;
create policy "visa_categories_read" on public.visa_categories for select using (true);
drop policy if exists "visa_categories_write" on public.visa_categories;
create policy "visa_categories_write" on public.visa_categories
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "visa_requirements_read" on public.visa_requirements;
create policy "visa_requirements_read" on public.visa_requirements for select using (true);
drop policy if exists "visa_requirements_write" on public.visa_requirements;
create policy "visa_requirements_write" on public.visa_requirements
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "diagnostic_rules_read" on public.diagnostic_rule_versions;
create policy "diagnostic_rules_read" on public.diagnostic_rule_versions
  for select using (ativa = true or public.dm_is_staff());
drop policy if exists "diagnostic_rules_write" on public.diagnostic_rule_versions;
create policy "diagnostic_rules_write" on public.diagnostic_rule_versions
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "rule_decision_logs_insert" on public.rule_engine_decision_logs;
create policy "rule_decision_logs_insert" on public.rule_engine_decision_logs
  for insert with check (true);
drop policy if exists "rule_decision_logs_staff" on public.rule_engine_decision_logs;
create policy "rule_decision_logs_staff" on public.rule_engine_decision_logs
  for select using (public.dm_is_staff());

-- Leads & Diagnostic Sessions
drop policy if exists "leads_public_insert" on public.leads;
create policy "leads_public_insert" on public.leads for insert with check (true);
drop policy if exists "leads_select" on public.leads;
create policy "leads_select" on public.leads
  for select using (
    public.dm_is_staff()
    or (public.dm_current_email() <> '' and lower(email) = public.dm_current_email())
  );
drop policy if exists "leads_staff_modify" on public.leads;
create policy "leads_staff_modify" on public.leads
  for update using (public.dm_is_staff()) with check (public.dm_is_staff());
drop policy if exists "leads_admin_delete" on public.leads;
create policy "leads_admin_delete" on public.leads
  for delete using (public.dm_is_admin());

drop policy if exists "diagnostic_sessions_public" on public.diagnostic_sessions;
create policy "diagnostic_sessions_public" on public.diagnostic_sessions
  for all using (true) with check (true);

-- Clients, Dependents, Cases, Documents, Deadlines, Tasks, Appointments, Viability
drop policy if exists "clients_select" on public.clients;
create policy "clients_select" on public.clients
  for select using (
    public.dm_is_staff()
    or user_id = public.dm_current_uid()
    or (public.dm_current_email() <> '' and lower(email) = public.dm_current_email())
  );
drop policy if exists "clients_staff_write" on public.clients;
create policy "clients_staff_write" on public.clients
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "dependents_select" on public.dependents;
create policy "dependents_select" on public.dependents
  for select using (public.dm_is_staff() or public.dm_owns_client(client_id));
drop policy if exists "dependents_staff_write" on public.dependents;
create policy "dependents_staff_write" on public.dependents
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "cases_select" on public.cases;
create policy "cases_select" on public.cases
  for select using (public.dm_is_staff() or public.dm_owns_client(client_id));
drop policy if exists "cases_staff_write" on public.cases;
create policy "cases_staff_write" on public.cases
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "case_documents_select" on public.case_documents;
create policy "case_documents_select" on public.case_documents
  for select using (public.dm_is_staff() or public.dm_owns_client(client_id));
drop policy if exists "case_documents_client_update" on public.case_documents;
create policy "case_documents_client_update" on public.case_documents
  for update using (public.dm_is_staff() or public.dm_owns_client(client_id))
  with check (public.dm_is_staff() or public.dm_owns_client(client_id));
drop policy if exists "case_documents_staff_insert_delete" on public.case_documents;
create policy "case_documents_staff_insert_delete" on public.case_documents
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "deadlines_select" on public.deadlines;
create policy "deadlines_select" on public.deadlines
  for select using (public.dm_is_staff() or public.dm_owns_client(client_id));
drop policy if exists "deadlines_staff_write" on public.deadlines;
create policy "deadlines_staff_write" on public.deadlines
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "tasks_select" on public.tasks;
create policy "tasks_select" on public.tasks
  for select using (public.dm_is_staff() or public.dm_owns_client(client_id));
drop policy if exists "tasks_client_insert" on public.tasks;
create policy "tasks_client_insert" on public.tasks
  for insert with check (public.dm_is_staff() or public.dm_owns_client(client_id));
drop policy if exists "tasks_staff_write" on public.tasks;
create policy "tasks_staff_write" on public.tasks
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "appointments_select" on public.appointments;
create policy "appointments_select" on public.appointments
  for select using (public.dm_is_staff() or public.dm_owns_client(client_id));
drop policy if exists "appointments_staff_write" on public.appointments;
create policy "appointments_staff_write" on public.appointments
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "communication_logs_select" on public.communication_logs;
create policy "communication_logs_select" on public.communication_logs
  for select using (
    public.dm_is_staff()
    or remetente_uid = public.dm_current_uid()
    or public.dm_owns_client(client_id)
  );
drop policy if exists "communication_logs_client_write" on public.communication_logs;
create policy "communication_logs_client_write" on public.communication_logs
  for insert with check (
    public.dm_is_staff()
    or (remetente_uid = public.dm_current_uid() and canal = 'Chat Portal')
  );
drop policy if exists "communication_logs_update" on public.communication_logs;
create policy "communication_logs_update" on public.communication_logs
  for update using (public.dm_is_staff() or public.dm_owns_client(client_id))
  with check (public.dm_is_staff() or public.dm_owns_client(client_id));
drop policy if exists "communication_logs_staff_delete" on public.communication_logs;
create policy "communication_logs_staff_delete" on public.communication_logs
  for delete using (public.dm_is_staff());

drop policy if exists "viability_select" on public.viability_assessments;
create policy "viability_select" on public.viability_assessments
  for select using (
    public.dm_is_staff()
    or (liberado_ao_cliente = true and public.dm_owns_client(client_id))
  );
drop policy if exists "viability_staff_write" on public.viability_assessments;
create policy "viability_staff_write" on public.viability_assessments
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

-- Financial tables (admin & consultor only — assistente isolated!)
drop policy if exists "case_financials_policy" on public.case_financials;
create policy "case_financials_policy" on public.case_financials
  for all using (public.dm_is_admin_or_consultor()) with check (public.dm_is_admin_or_consultor());

drop policy if exists "budgets_policy" on public.budgets;
create policy "budgets_policy" on public.budgets
  for all using (public.dm_is_admin_or_consultor()) with check (public.dm_is_admin_or_consultor());

drop policy if exists "financial_records_select" on public.financial_records;
create policy "financial_records_select" on public.financial_records
  for select using (public.dm_is_admin_or_consultor() or public.dm_owns_client(client_id));
drop policy if exists "financial_records_write" on public.financial_records;
create policy "financial_records_write" on public.financial_records
  for all using (public.dm_is_admin_or_consultor()) with check (public.dm_is_admin_or_consultor());

-- Templates, Generated Docs & Media
drop policy if exists "message_templates_staff" on public.message_templates;
create policy "message_templates_staff" on public.message_templates
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "document_templates_staff" on public.document_templates;
create policy "document_templates_staff" on public.document_templates
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "generated_docs_select" on public.generated_documents;
create policy "generated_docs_select" on public.generated_documents
  for select using (
    public.dm_is_admin_or_consultor()
    or (public.dm_is_staff() and financeiro = false)
    or (liberado_ao_cliente = true and public.dm_owns_client(client_id))
  );
drop policy if exists "generated_docs_client_sign" on public.generated_documents;
create policy "generated_docs_client_sign" on public.generated_documents
  for update using (
    public.dm_is_staff()
    or (liberado_ao_cliente = true and public.dm_owns_client(client_id))
  )
  with check (
    public.dm_is_staff()
    or (liberado_ao_cliente = true and public.dm_owns_client(client_id))
  );
drop policy if exists "generated_docs_staff_all" on public.generated_documents;
create policy "generated_docs_staff_all" on public.generated_documents
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "media_assets_read" on public.media_assets;
create policy "media_assets_read" on public.media_assets for select using (true);
drop policy if exists "media_assets_write" on public.media_assets;
create policy "media_assets_write" on public.media_assets
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

-- Notifications, Push Subscriptions, Testimonials
drop policy if exists "push_subs_own" on public.push_subscriptions;
create policy "push_subs_own" on public.push_subscriptions
  for all using (uid = public.dm_current_uid() or public.dm_is_staff())
  with check (uid = public.dm_current_uid() or public.dm_is_staff());

drop policy if exists "client_notifications_select" on public.client_notifications;
create policy "client_notifications_select" on public.client_notifications
  for select using (public.dm_is_staff() or public.dm_owns_client(client_id));
drop policy if exists "client_notifications_update" on public.client_notifications;
create policy "client_notifications_update" on public.client_notifications
  for update using (public.dm_is_staff() or public.dm_owns_client(client_id))
  with check (public.dm_is_staff() or public.dm_owns_client(client_id));
drop policy if exists "client_notifications_staff_write" on public.client_notifications;
create policy "client_notifications_staff_write" on public.client_notifications
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

drop policy if exists "testimonials_read" on public.client_testimonials;
create policy "testimonials_read" on public.client_testimonials
  for select using ((aprovado = true and autorizado = true) or public.dm_is_staff());
drop policy if exists "testimonials_public_insert" on public.client_testimonials;
create policy "testimonials_public_insert" on public.client_testimonials
  for insert with check (aprovado = false);
drop policy if exists "testimonials_staff_write" on public.client_testimonials;
create policy "testimonials_staff_write" on public.client_testimonials
  for all using (public.dm_is_staff()) with check (public.dm_is_staff());

-- User Private Identity Docs & Cost Simulations
drop policy if exists "identity_docs_own" on public.user_identity_documents;
create policy "identity_docs_own" on public.user_identity_documents
  for all using (owner_uid = public.dm_current_uid() or public.dm_is_staff())
  with check (owner_uid = public.dm_current_uid() or public.dm_is_staff());

drop policy if exists "cost_sims_own" on public.client_cost_simulations;
create policy "cost_sims_own" on public.client_cost_simulations
  for all using (owner_uid = public.dm_current_uid() or public.dm_is_staff())
  with check (owner_uid = public.dm_current_uid() or public.dm_is_staff());

-- Backups & Audit Logs
drop policy if exists "backup_snapshots_admin" on public.client_backup_snapshots;
create policy "backup_snapshots_admin" on public.client_backup_snapshots
  for all using (public.dm_is_admin()) with check (public.dm_is_admin());

drop policy if exists "backup_chunks_admin" on public.client_backup_chunks;
create policy "backup_chunks_admin" on public.client_backup_chunks
  for all using (public.dm_is_admin()) with check (public.dm_is_admin());

drop policy if exists "audit_logs_insert" on public.audit_logs;
create policy "audit_logs_insert" on public.audit_logs
  for insert with check (auth.uid() is not null);
drop policy if exists "audit_logs_read_staff" on public.audit_logs;
create policy "audit_logs_read_staff" on public.audit_logs
  for select using (public.dm_is_staff());

drop policy if exists "admin_action_logs_insert" on public.admin_action_logs;
create policy "admin_action_logs_insert" on public.admin_action_logs
  for insert with check (public.dm_is_staff());
drop policy if exists "admin_action_logs_read" on public.admin_action_logs;
create policy "admin_action_logs_read" on public.admin_action_logs
  for select using (public.dm_is_staff());

-- -----------------------------------------------------------------------------
-- 11. Supabase Realtime (somente tabelas que exigem sincronização ao vivo)
-- -----------------------------------------------------------------------------
do $$
declare
  rt_tbl text;
  rt_tables text[] := array[
    'user_profiles', 'clients', 'leads', 'cases', 'case_documents',
    'deadlines', 'communication_logs', 'client_notifications',
    'partners', 'partners_public', 'partner_proposals',
    'user_identity_documents', 'client_cost_simulations', 'admin_action_logs'
  ];
begin
  foreach rt_tbl in array rt_tables loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = rt_tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I;', rt_tbl);
    end if;
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- 12. Supabase Storage Buckets (Público e Privado) + Políticas
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('public-media', 'public-media', true, 15728640),
  ('private-documents', 'private-documents', false, 20971520)
on conflict (id) do nothing;

drop policy if exists "public_media_select" on storage.objects;
create policy "public_media_select" on storage.objects
  for select using (bucket_id = 'public-media');

drop policy if exists "public_media_staff_write" on storage.objects;
create policy "public_media_staff_write" on storage.objects
  for all using (bucket_id = 'public-media' and public.dm_is_staff())
  with check (bucket_id = 'public-media' and public.dm_is_staff());

drop policy if exists "private_docs_authenticated" on storage.objects;
create policy "private_docs_authenticated" on storage.objects
  for all using (
    bucket_id = 'private-documents'
    and (public.dm_is_staff() or auth.uid() is not null)
  )
  with check (
    bucket_id = 'private-documents'
    and (public.dm_is_staff() or auth.uid() is not null)
  );
