-- fence-1 (owner 1 Dec 2026): "Oliareen's Doctor desk shows in Costareen - one business's feature must not join another".
-- The Doctor desk (app 'clinic') now opens only in a business with business_config app_on_clinic = '1'
-- (handlers/apps.js BIZ_ONLY). Every business that already has a doctor keeps it; nobody else gets it.
insert into public.business_config (business_id, key, value)
select distinct d.business_id, 'app_on_clinic', '1' from public.clinic_doctors d
on conflict (business_id, key) do nothing;
