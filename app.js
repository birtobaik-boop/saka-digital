const db=supabase.createClient(SUPABASE_URL,SUPABASE_KEY),$=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let user,admin,peran,me,list=[];
const PERAN={super_admin:'Super Admin',admin:'Admin Kota Ternate',ketua:'Ketua Dewan Saka',wakil:'Wakil Ketua',sekretaris:'Sekretaris',bendahara:'Bendahara',pemimpin_krida:'Pemimpin Krida',pamong:'Pamong Saka',instruktur:'Instruktur',anggota:'Anggota'};
const aktif=()=>['Aktif','Alumni'].includes(me?.status);
const F=s=>s.split(',').map(x=>x.split(':'));
const AF=F('nia:NIA,nama:Nama,tempat_lahir:Tempat lahir,tanggal_lahir:Tanggal lahir:date,jk:Jenis kelamin:L|P,alamat:Alamat:area,whatsapp:WhatsApp,email:Email:email,sekolah:Sekolah,kelas:Kelas,pangkalan:Pangkalan,gudep:Gudep,tgl_gabung:Tanggal bergabung:date,angkatan:Angkatan,status:Status:Menunggu|Aktif|Nonaktif|Alumni');
const UBAH='nama,tempat_lahir,tanggal_lahir,alamat,whatsapp,sekolah,kelas'.split(',');
const acara=F('judul:Judul,tanggal:Tanggal:date,tempat:Tempat,keterangan:Keterangan:area');
const T={kegiatan:['Kegiatan',acara],pelatihan:['Pelatihan',acara],
prestasi:['Prestasi',F('anggota_id:Anggota:member,judul:Prestasi,tingkat:Tingkat,tanggal:Tanggal:date')],
dokumen:['Dokumen',F('judul:Judul,anggota_id:Untuk (kosong = semua):member,path:Berkas:file')],
pengumuman:['Pengumuman',F('judul:Judul,tanggal:Tanggal:date,isi:Isi:area')]};
const ok=r=>{if(r.error){alert(r.error.message);throw r.error}return r.data};
async function all(t){let a=[],i=0,d;do{d=ok(await db.from(t).select('*').order(t=='anggota_nik'?'anggota_id':'id').range(i,i+999));a.push(...d);i+=1000}while(d.length==1000);return a}
const nama=id=>list.find(a=>a.id==id)?.nama||'';
const url=async p=>p?ok(await db.storage.from('berkas').createSignedUrl(p,300)).signedUrl:'';
const table=(h,rows)=>`<div class="wrap"><table><tr>${h.map(x=>`<th>${x}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')||'<tr><td colspan="9">Belum ada data.</td></tr>'}</table></div>`;
const btn=(t,fn,alt)=>{const id='b'+Math.random().toString(36).slice(2);setTimeout(()=>{const e=document.getElementById(id);if(e)e.onclick=fn});return `<button id="${id}" class="${alt?'alt':''}">${t}</button>`};

function form(title,fields,val,save){
 const d=$('#d');
 d.innerHTML=`<h3>${title}</h3><form>${fields.map(([k,l,t='text'])=>{const v=esc(val[k]);let i;
  if(t=='area')i=`<textarea name="${k}">${v}</textarea>`;
  else if(t=='member')i=`<select name="${k}"><option value="">—</option>${list.map(a=>`<option value="${a.id}" ${a.id==val[k]?'selected':''}>${esc(a.nama)}</option>`).join('')}</select>`;
  else if(t.includes('|'))i=`<select name="${k}">${t.split('|').map(o=>`<option ${o==val[k]?'selected':''}>${o}</option>`).join('')}</select>`;
  else i=`<input name="${k}" type="${t}" ${t=='file'?'':`value="${v}"`} ${k=='nama'||k=='judul'?'required':''}>`;
  return `<label>${l}${i}</label>`}).join('')}<button>Simpan</button> <button type="button" class="alt" id="x">Batal</button></form>`;
 d.showModal();$('#x').onclick=()=>d.close();
 d.querySelector('form').onsubmit=async e=>{e.preventDefault();const o={};
  for(const[k,,t]of fields){const el=e.target.elements[k];o[k]=t=='file'?el.files[0]:el.value.trim()||null}
  await save(o);d.close();route()};
}
const upload=async(path,f)=>{ok(await db.storage.from('berkas').upload(path,f,{upsert:true}));return path};

async function editAnggota(a={}){
 const n=a.id?ok(await db.from('anggota_nik').select('nik').eq('anggota_id',a.id).maybeSingle()):null;
 form('Data anggota',[...AF,['nik','NIK (16 digit, hanya admin)'],['foto','Foto','file']],{...a,nik:n?.nik},async o=>{
  const{nik,foto,...x}=o;
  if(nik&&!/^\d{16}$/.test(nik)){alert('NIK harus 16 digit');throw 0}
  const r=ok(await db.from('anggota').upsert(a.id?{id:a.id,...x}:x).select().single());
  a.id=r.id;
  if(nik)ok(await db.from('anggota_nik').upsert({anggota_id:r.id,nik}));
  if(foto)ok(await db.from('anggota').update({foto:await upload(r.id+'/foto',foto)}).eq('id',r.id));
 });
}
const hapus=async(t,id,path)=>{if(!confirm('Hapus data ini?'))return;if(path)await db.storage.from('berkas').remove([path]);ok(await db.from(t).delete().eq('id',id));route()};

async function profil(a){
 const h=ok(await db.from('riwayat').select('*').eq('anggota_id',a.id).order('waktu'));
 const f=await url(a.foto);
 return `<div class="card">${f?`<img src="${f}" width="120" alt="Foto">`:''}${table(['Data','Isi'],AF.map(([k,l])=>[l,esc(a[k])]))}</div><h3>Riwayat keanggotaan</h3>${table(['Waktu','Status'],h.map(r=>[new Date(r.waktu).toLocaleString('id-ID'),esc(r.status)]))}`;
}
function ekspor(jenis,rows){
 const h=AF.map(x=>x[1]),b=rows.map(a=>AF.map(x=>a[x[0]]??''));
 if(jenis=='xlsx'){const w=XLSX.utils.book_new();XLSX.utils.book_append_sheet(w,XLSX.utils.aoa_to_sheet([h,...b]),'Anggota');XLSX.writeFile(w,'anggota.xlsx');return}
 const p=new jspdf.jsPDF('l');p.text('Database Saka Bhayangkara Polres Ternate',14,12);p.autoTable({head:[h],body:b,startY:18,styles:{fontSize:6},headStyles:{fillColor:[179,18,27]}});p.save('anggota.pdf');
}

const P={
async peran(){
 const r=ok(await db.from('profiles').select('*').order('email'));
 setTimeout(()=>document.querySelectorAll('[data-u]').forEach(s=>s.onchange=async()=>{
  if(confirm('Ubah peran menjadi '+PERAN[s.value]+'?'))ok(await db.rpc('ubah_peran',{target:s.dataset.u,peran:s.value}));route()}));
 return table(['Akun','Peran'],r.map(x=>[esc(x.email),x.id==user.id?PERAN[x.role]:`<select data-u="${x.id}">${Object.entries(PERAN).map(([k,v])=>`<option value="${k}" ${k==x.role?'selected':''}>${v}</option>`).join('')}</select>`]));
},
async dashboard(){
 const by=k=>{const c={};list.forEach(a=>c[a[k]||'Belum diisi']=(c[a[k]||'Belum diisi']||0)+1);return Object.entries(c)};
 const chart=(t,k)=>`<div class="card"><b>${t}</b>${by(k).map(([n,v])=>`<div>${esc(n)}: ${v}<div class="bar" style="width:${v/list.length*100}%"></div></div>`).join('')}</div>`;
 return `<div class="stat">${[['Total anggota',list.length],...['Aktif','Menunggu','Alumni'].map(s=>[s,list.filter(a=>a.status==s).length])].map(([l,v])=>`<div class="card">${l}<b>${v}</b></div>`).join('')}</div>${chart('Angkatan','angkatan')}${chart('Jenis kelamin','jk')}${chart('Pangkalan','pangkalan')}`;
},
async anggota(){
 setTimeout(()=>{const draw=()=>{const q=$('#q').value.toLowerCase(),r=list.filter(a=>[a.nama,a.nia,a.pangkalan,a.angkatan,a.status].join(' ').toLowerCase().includes(q));
  $('#t').innerHTML=table(['NIA','Nama','Pangkalan','Status','Aksi'],r.map(a=>[esc(a.nia),esc(a.nama),esc(a.pangkalan),a.status,
   btn('Lihat',async()=>$('#m').innerHTML=btn('Cetak',()=>print())+await profil(a))+btn('Edit',()=>editAnggota({...a}))+
   (a.status=='Menunggu'?btn('Verifikasi',async()=>{ok(await db.from('anggota').update({status:'Aktif'}).eq('id',a.id));route()},1):'')+btn('Hapus',()=>hapus('anggota',a.id,a.foto),1)]))};
  $('#q').oninput=draw;draw()});
 const rows=()=>list;
 return `${btn('Tambah anggota',()=>editAnggota())}${btn('Excel',()=>ekspor('xlsx',rows()),1)}${btn('PDF',()=>ekspor('pdf',rows()),1)}<input id="q" placeholder="Cari nama, NIA, pangkalan, angkatan, status"><div id="t"></div>`;
},
async pengajuan(){
 const r=ok(await db.from('pengajuan').select('*').order('waktu',{ascending:false}));
 const isi=x=>Object.entries(x.perubahan).filter(([k])=>UBAH.includes(k));
 const putus=async(x,s)=>{if(s=='Disetujui')ok(await db.from('anggota').update(Object.fromEntries(isi(x))).eq('id',x.anggota_id));ok(await db.from('pengajuan').update({status:s}).eq('id',x.id));route()};
 return (admin?'':btn('Ajukan perubahan',()=>form('Ajukan perubahan',AF.filter(x=>UBAH.includes(x[0])),me,async o=>{
   const p=Object.fromEntries(Object.entries(o).filter(([k,v])=>v&&v!=me[k]));
   if(Object.keys(p).length)ok(await db.from('pengajuan').insert({anggota_id:me.id,perubahan:p}))})))+
  table(['Anggota','Perubahan','Status',''],r.map(x=>[esc(admin?nama(x.anggota_id):me.nama),isi(x).map(([k,v])=>esc(k+': '+v)).join('<br>'),esc(x.status),admin&&x.status=='Menunggu'?btn('Setujui',()=>putus(x,'Disetujui'))+btn('Tolak',()=>putus(x,'Ditolak'),1):'']));
},
async profil(){return profil(me)},
async audit(){const r=ok(await db.from('audit_log').select('*').order('id',{ascending:false}).limit(200));
 return table(['Waktu','Pengguna','Aksi','Data'],r.map(x=>[new Date(x.waktu).toLocaleString('id-ID'),esc(x.user_id?.slice(0,8)),esc(x.aksi+' '+x.tabel),esc(x.data?.nama||x.data?.judul||'')]))},
async backup(){
 const urut=['anggota','anggota_nik','pengajuan',...Object.keys(T)];
 setTimeout(()=>$('#r').onchange=async e=>{const j=JSON.parse(await e.target.files[0].text());if(!confirm('Pulihkan data? Data dengan ID sama akan ditimpa.'))return;
  for(const t of urut)if(j[t]?.length)ok(await db.from(t).upsert(j[t]));alert('Pemulihan selesai');route()});
 return `<div class="card"><p>Berisi NIK. Simpan di tempat aman. Foto dan berkas tidak ikut.</p>${btn('Unduh backup',async()=>{const j={};for(const t of [...urut,'riwayat','audit_log'])j[t]=await all(t);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(j)]));a.download='backup-saka-'+new Date().toISOString().slice(0,10)+'.json';a.click()})}<p>Pulihkan dari berkas:</p><input type="file" id="r" accept=".json"></div>`;
}};

async function modul(t){
 const[label,fields]=T[t],r=ok(await db.from(t).select('*'));
 const edit=(x={})=>form(label,fields,x,async o=>{
  if('path'in o){const f=o.path;delete o.path;if(f)o.path=await upload((o.anggota_id||'umum')+'/'+Date.now()+'-'+f.name.replace(/[^\w.-]/g,'_'),f)}
  ok(await db.from(t).upsert(x.id?{id:x.id,...o}:o))});
 // berkas dokumen tidak dipindahkan saat pemiliknya diubah: hapus lalu unggah ulang
 const cell=(x,[k,,ty])=>ty=='member'?esc(x[k]?nama(x[k]):'Semua'):ty=='file'?(x[k]?btn('Buka',async()=>location.assign(await url(x[k]))):''):esc(x[k]);
 return (admin?btn('Tambah '+label.toLowerCase(),()=>edit()):'')+table([...fields.map(f=>f[1]),''],r.map(x=>[...fields.map(f=>cell(x,f)),admin?(t=='dokumen'?'':btn('Edit',()=>edit(x)))+btn('Hapus',()=>hapus(t,x.id,x.path),1):'']));
}

async function route(){
 if(!user)return;
 const menu=admin?['dashboard','anggota','pengajuan',...Object.keys(T),'audit','backup',...(peran=='super_admin'?['peran']:[])]:aktif()?['profil','pengajuan',...Object.keys(T)]:['profil'];
 const h=menu.includes(location.hash.slice(1))?location.hash.slice(1):menu[0];
 $('#nav').innerHTML=menu.map(k=>`<a href="#${k}" class="${k==h?'on':''}">${k[0].toUpperCase()+k.slice(1)}</a>`).join('');
 list=await all('anggota');me=list.find(a=>a.user_id==user.id);
 if(!admin&&!me){$('#nav').innerHTML='';const kolom=AF.filter(([k])=>'nama,tempat_lahir,tanggal_lahir,jk,alamat,whatsapp,sekolah,kelas,pangkalan'.split(',').includes(k));
  $('#m').innerHTML='<div class="card"><h3>Lengkapi pendaftaran</h3>'+btn('Isi data anggota',()=>form('Pendaftaran anggota',kolom,{},async o=>ok(await db.rpc('daftar_anggota',{d:o}))))+'</div>';return}
 $('#m').innerHTML=T[h]?await modul(h):await P[h]();
 if(!admin&&!aktif())$('#m').insertAdjacentHTML('afterbegin','<div class="card">Status Anda: <b>'+esc(me.status)+'</b>. Menu lain terbuka setelah disetujui admin.</div>');
}
function masuk(){
 $('#nav').innerHTML='';
 $('#m').innerHTML=`<form class="card" style="max-width:360px;margin:auto"><h2>Masuk</h2><label>Email<input id="e" type="email" required></label><label>Kata sandi<input id="p" type="password" minlength="8" required></label><button>Masuk</button> <button type="button" class="alt" id="reg">Daftar</button> <button type="button" class="alt" id="lupa">Lupa sandi</button></form>`;
 const cred=()=>({email:$('#e').value,password:$('#p').value}),back=location.href.split('#')[0];
 $('form').onsubmit=async e=>{e.preventDefault();ok(await db.auth.signInWithPassword(cred()))};
 $('#reg').onclick=async()=>{if(!$('form').reportValidity())return;ok(await db.auth.signUp({...cred(),options:{emailRedirectTo:back}}));alert('Cek email untuk konfirmasi.')};
 $('#lupa').onclick=async()=>{ok(await db.auth.resetPasswordForEmail($('#e').value,{redirectTo:back}));alert('Cek email Anda.')};
}
async function start(s){
 user=s?.user;$('#out').hidden=!user;
 if(!user)return masuk();
 peran=ok(await db.from('profiles').select('role').eq('id',user.id).single()).role;
 admin=['super_admin','admin'].includes(peran);route();
}
db.auth.onAuthStateChange((ev,s)=>setTimeout(async()=>{
 if(ev=='PASSWORD_RECOVERY'){const p=prompt('Kata sandi baru (min. 8 karakter)');if(p)ok(await db.auth.updateUser({password:p}))}
 if(ev=='INITIAL_SESSION'||s?.user?.id!=user?.id)start(s)}));
$('#out').onclick=()=>db.auth.signOut();
onhashchange=route;
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
