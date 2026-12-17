-- Cria o bucket público usado para imagens e arquivos do portfólio.
insert into storage.buckets (id, name, public)
values ('project-images', 'project-images', true)
on conflict (id) do nothing;

create policy "Imagens Publicas - Visualizacao"
on storage.objects for select
using (bucket_id = 'project-images');

create policy "Upload de Imagens"
on storage.objects for insert
with check (bucket_id = 'project-images');

create policy "Atualizacao de Imagens"
on storage.objects for update
using (bucket_id = 'project-images');

create policy "Exclusao de Imagens"
on storage.objects for delete
using (bucket_id = 'project-images');
