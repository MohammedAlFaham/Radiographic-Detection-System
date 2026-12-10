-- NeuroForge / Step 2 / Migration 004
-- File: supabase/migrations/004_metrics_and_audit_rpc.sql
-- Aggregate-only doctor performance RPC and controlled audit-log writer.

begin;

create or replace function public.get_model_metrics(from_date timestamptz)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_total_reviews bigint := 0;
  v_correct_reviews bigint := 0;
  v_other_reviews bigint := 0;
  v_latest_review timestamptz;
  v_overall_accuracy numeric;
  v_overall_status text;
  v_class_metrics jsonb := '{}'::jsonb;
  v_reviews_per_class jsonb := '{}'::jsonb;
  v_macro_precision numeric;
  v_macro_recall numeric;
  v_macro_f1 numeric;
  v_macro_classes integer := 0;
  v_macro_sample_size bigint := 0;
  v_macro_status text;
begin
  if not app_private.is_admin() and not app_private.is_verified_doctor() then
    raise exception 'Model performance is available to verified doctors and admins only.'
      using errcode = '42501';
  end if;

  select
    count(*),
    count(*) filter (where r.predicted_class = r.confirmed_class),
    count(*) filter (where r.confirmed_class = 'Other / not supported'),
    max(r.created_at)
  into v_total_reviews, v_correct_reviews, v_other_reviews, v_latest_review
  from public.scan_reviews r
  where from_date is null or r.created_at >= from_date;

  if v_total_reviews < 30 then
    v_overall_accuracy := null;
    v_overall_status := format('Not enough data yet (%s of 30 reviews)', v_total_reviews);
  else
    v_overall_accuracy := round(v_correct_reviews::numeric / nullif(v_total_reviews, 0), 4);
    v_overall_status := 'available';
  end if;

  -- The per-class sample size is the number of doctor-confirmed cases whose
  -- confirmed_class equals that class. TP/FP/FN use the exact PDF definitions.
  with filtered as materialized (
    select r.predicted_class, r.confirmed_class
    from public.scan_reviews r
    where from_date is null or r.created_at >= from_date
  ),
  class_names(class_name) as (
    values ('Normal'), ('Pneumonia'), ('Tuberculosis'), ('COVID-19')
  ),
  class_stats as (
    select
      n.class_name,
      count(*) filter (where f.confirmed_class = n.class_name) as case_count,
      count(*) filter (
        where f.predicted_class = n.class_name and f.confirmed_class = n.class_name
      ) as true_positive,
      count(*) filter (
        where f.predicted_class = n.class_name and f.confirmed_class <> n.class_name
      ) as false_positive,
      count(*) filter (
        where f.confirmed_class = n.class_name and f.predicted_class <> n.class_name
      ) as false_negative
    from class_names n
    left join filtered f on true
    group by n.class_name
  ),
  rates as (
    select
      s.*,
      case
        when v_total_reviews < 30 or s.case_count < 10 or s.true_positive + s.false_positive = 0 then null
        else round(s.true_positive::numeric / (s.true_positive + s.false_positive), 4)
      end as precision_value,
      case
        when v_total_reviews < 30 or s.case_count < 10 or s.true_positive + s.false_negative = 0 then null
        else round(s.true_positive::numeric / (s.true_positive + s.false_negative), 4)
      end as recall_value
    from class_stats s
  ),
  final_rates as (
    select
      r.*,
      case
        when r.precision_value is null or r.recall_value is null
             or r.precision_value + r.recall_value = 0 then null
        else round(
          2 * r.precision_value * r.recall_value /
          (r.precision_value + r.recall_value),
          4
        )
      end as f1_value
    from rates r
  )
  select coalesce(
    jsonb_object_agg(
      f.class_name,
      jsonb_build_object(
        'status', case
          when f.case_count < 10 then 'Insufficient data'
          when v_total_reviews < 30 then v_overall_status
          else 'available'
        end,
        'sample_size', f.case_count,
        'precision', f.precision_value,
        'recall', f.recall_value,
        'f1', f.f1_value
      )
    ),
    '{}'::jsonb
  )
  into v_class_metrics
  from final_rates f;

  with filtered as materialized (
    select r.predicted_class, r.confirmed_class
    from public.scan_reviews r
    where from_date is null or r.created_at >= from_date
  ),
  class_names(class_name) as (
    values ('Normal'), ('Pneumonia'), ('Tuberculosis'), ('COVID-19')
  )
  select coalesce(
    jsonb_object_agg(
      n.class_name,
      (select count(*) from filtered f where f.confirmed_class = n.class_name)
    ),
    '{}'::jsonb
  )
  into v_reviews_per_class
  from class_names n;

  -- The macro average is the plain arithmetic mean of available per-class
  -- precision, recall and F1 values for classes with at least 10 confirmed
  -- cases. N/A metrics (zero denominator) are excluded from that metric's mean.
  with filtered as materialized (
    select r.predicted_class, r.confirmed_class
    from public.scan_reviews r
    where from_date is null or r.created_at >= from_date
  ),
  class_names(class_name) as (
    values ('Normal'), ('Pneumonia'), ('Tuberculosis'), ('COVID-19')
  ),
  class_stats as (
    select
      n.class_name,
      count(*) filter (where f.confirmed_class = n.class_name) as case_count,
      count(*) filter (
        where f.predicted_class = n.class_name and f.confirmed_class = n.class_name
      ) as true_positive,
      count(*) filter (
        where f.predicted_class = n.class_name and f.confirmed_class <> n.class_name
      ) as false_positive,
      count(*) filter (
        where f.confirmed_class = n.class_name and f.predicted_class <> n.class_name
      ) as false_negative
    from class_names n
    left join filtered f on true
    group by n.class_name
  ),
  rates as (
    select
      s.*,
      case when v_total_reviews < 30 or s.case_count < 10 or s.true_positive + s.false_positive = 0
        then null else s.true_positive::numeric / (s.true_positive + s.false_positive) end as precision_value,
      case when v_total_reviews < 30 or s.case_count < 10 or s.true_positive + s.false_negative = 0
        then null else s.true_positive::numeric / (s.true_positive + s.false_negative) end as recall_value
    from class_stats s
  ),
  final_rates as (
    select
      r.*,
      case when r.precision_value is null or r.recall_value is null
                 or r.precision_value + r.recall_value = 0
        then null
        else 2 * r.precision_value * r.recall_value /
             (r.precision_value + r.recall_value)
      end as f1_value
    from rates r
  )
  select
    round(avg(f.precision_value) filter (where f.precision_value is not null), 4),
    round(avg(f.recall_value) filter (where f.recall_value is not null), 4),
    round(avg(f.f1_value) filter (where f.f1_value is not null), 4),
    count(*) filter (where f.case_count >= 10),
    coalesce(sum(f.case_count) filter (where f.case_count >= 10), 0)
  into
    v_macro_precision, v_macro_recall, v_macro_f1, v_macro_classes, v_macro_sample_size
  from final_rates f;

  if v_total_reviews < 30 then
    v_macro_status := v_overall_status;
  elsif v_macro_classes = 0 then
    v_macro_status := 'Insufficient data';
  else
    v_macro_status := 'available';
  end if;

  return jsonb_build_object(
    'from_date', from_date,
    'total_reviews', v_total_reviews,
    'latest_review_at', v_latest_review,
    'overall_accuracy', v_overall_accuracy,
    'overall_accuracy_sample_size', v_total_reviews,
    'overall_status', v_overall_status,
    'cases_marked_other', v_other_reviews,
    'reviews_per_confirmed_class', v_reviews_per_class,
    'class_metrics', v_class_metrics,
    'macro_average', jsonb_build_object(
      'status', v_macro_status,
      'precision', v_macro_precision,
      'recall', v_macro_recall,
      'f1', v_macro_f1,
      'classes_included', v_macro_classes,
      'sample_size', v_macro_sample_size
    )
  );
end;
$$;

-- Explicit admin/server audit event writer, used for actions that do not
-- naturally update a row (for example CSV exports). Do not put patient data or
-- raw email/phone/registration values in p_details.
create or replace function public.write_audit_log(
  p_action text,
  p_target_table text,
  p_target_id text default null,
  p_details jsonb default '{}'::jsonb,
  p_actor_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_actor_id uuid;
begin
  if app_private.is_service_role() then
    v_actor_id := p_actor_id;
    if p_actor_id is not null and not exists (
      select 1 from public.profiles p
       where p.id = p_actor_id and p.is_admin is true and p.suspended is false
    ) then
      raise exception 'p_actor_id must identify an active admin.' using errcode = '42501';
    end if;
  else
    if not app_private.is_admin() then
      raise exception 'Only admins or trusted server-side code may write audit entries.'
        using errcode = '42501';
    end if;
    if p_actor_id is not null and p_actor_id <> auth.uid() then
      raise exception 'An authenticated admin cannot write an audit event for another actor.'
        using errcode = '42501';
    end if;
    v_actor_id := auth.uid();
  end if;

  if p_action is null or length(btrim(p_action)) = 0
     or p_target_table is null or length(btrim(p_target_table)) = 0 then
    raise exception 'Audit action and target table are required.' using errcode = '22023';
  end if;

  if app_private.contains_likely_patient_data(
       concat_ws(' ', p_action, p_target_table, coalesce(p_details, '{}'::jsonb)::text)
     ) then
    raise exception 'Audit metadata must not contain patient-identifying information.'
      using errcode = '22023';
  end if;

  if octet_length(coalesce(p_details, '{}'::jsonb)::text) > 16384 then
    raise exception 'Audit details must not exceed 16 KB.' using errcode = '22023';
  end if;

  insert into public.audit_log (admin_id, action, target_table, target_id, details)
  values (
    v_actor_id,
    left(btrim(p_action), 120),
    left(btrim(p_target_table), 80),
    p_target_id,
    coalesce(p_details, '{}'::jsonb)
  )
  returning id into v_id;

  return v_id;
end;
$$;

comment on function public.get_model_metrics(timestamptz) is
  'Returns aggregate-only model metrics for verified doctors and admins. NULL from_date means all time. No individual scan review rows are returned.';
comment on function public.write_audit_log(text, text, text, jsonb, uuid) is
  'Writes an audit event for admins or trusted server-side service-role code. Do not include patient data or raw private profile values.';

commit;
