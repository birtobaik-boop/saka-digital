-- TAHAP 1: peran, pendaftaran anggota, hak akses. Jalankan SATU KALI.
begin;
alter table profiles drop constraint if exists profiles_role_check;
alter table profiles add constraint profiles_role_check check(role in('super_admin','admin','ketua','wakil','sekretaris','bendahara','pemimpin_krida','pamong','instruktur','anggota'));
update profiles set role='super_admin' where role='admin';

create or replace function is_admin() returns boolean language sql stable security definer set search_path=public as $$select exists(select 1 from profiles where id=auth.uid() and role in('super_admin','admin'))$$;
-- pendaftar yang belum disetujui tidak boleh membaca data organisasi
create or replace function my_id() returns uuid language sql stable security definer set search_path=public as $$select id from anggota where user_id=auth.uid() and status in('Aktif','Alumni')$$;

create or replace function daftar_anggota(d jsonb) returns void language plpgsql security definer set search_path=public as $$
declare e text;
begin
 select lower(email) into e from auth.users where id=auth.uid() and email_confirmed_at is not null;
 if e is null then raise exception 'Email belum dikonfirmasi'; end if;
 if exists(select 1 from anggota where email=e or user_id=auth.uid()) then raise exception 'Data Anda sudah terdaftar'; end if;
 if coalesce(trim(d->>'nama'),'')='' then raise exception 'Nama wajib diisi'; end if;
 insert into anggota(nama,tempat_lahir,tanggal_lahir,jk,alamat,whatsapp,email,sekolah,kelas,pangkalan,status)
 values(trim(d->>'nama'),d->>'tempat_lahir',nullif(d->>'tanggal_lahir','')::date,nullif(d->>'jk',''),d->>'alamat',d->>'whatsapp',e,d->>'sekolah',d->>'kelas',d->>'pangkalan','Menunggu');
end$$;

create or replace function ubah_peran(target uuid,peran text) returns void language plpgsql security definer set search_path=public as $$
begin
 if not exists(select 1 from profiles where id=auth.uid() and role='super_admin') then raise exception 'Hanya Super Admin'; end if;
 if target=auth.uid() then raise exception 'Peran sendiri tidak bisa diubah'; end if;
 update profiles set role=peran where id=target;
 insert into audit_log(user_id,aksi,tabel,data) values(auth.uid(),'UPDATE','profiles',jsonb_build_object('id',target,'role',peran));
end$$;

revoke execute on function daftar_anggota(jsonb),ubah_peran(uuid,text) from public,anon;
grant execute on function daftar_anggota(jsonb),ubah_peran(uuid,text) to authenticated;
commit;
