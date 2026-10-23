drop trigger if exists audit_number_sequences on public.number_sequences;
create trigger audit_number_sequences after update on public.number_sequences
  for each row when (
    old.prefix is distinct from new.prefix or old.padding is distinct from new.padding
    or old.include_year is distinct from new.include_year or old.reset_yearly is distinct from new.reset_yearly
    or old.label is distinct from new.label
    or (old.next_value is distinct from new.next_value and old.current_year = new.current_year and new.next_value <> old.next_value + 1)
  )
  execute function public.audit_trigger();