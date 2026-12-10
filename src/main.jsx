import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import { ArrowRight, BadgeCheck, Box, Instagram, LockKeyhole, LogOut, Mail, Package, Search, ShieldCheck, Sparkles, Truck, UserRound, Users, X } from 'lucide-react';
import './style.css';

const DEFAULT_FIELD_LABELS = { full_name:'Nom et prénom', username:'Nom d’utilisateur', test:'Mot de passe', test2:'TEST', email:'Adresse e-mail', phone:'Téléphone', date_of_birth:'Date de naissance', instagram:'Instagram', tiktok:'TikTok', followers:"Nombre d'abonnés", address:'Adresse postale' };

const supabase = import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY
  ? createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
  : null;

function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState('');
  const [profileLoading, setProfileLoading] = useState(false);
  const [page, setPage] = useState('login');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [orders, setOrders] = useState([]);
  const [collabs, setCollabs] = useState([]);
  const [selectedCollab, setSelectedCollab] = useState(null);
  const [search, setSearch] = useState('');
  const [newOrder, setNewOrder] = useState({ collaborator_id:'', reference:'', products:'', status:'En préparation', tracking_number:'', tracking_url:'' });
  const [fieldLabels, setFieldLabels] = useState(DEFAULT_FIELD_LABELS);
  const [labelDraft, setLabelDraft] = useState(DEFAULT_FIELD_LABELS);

  useEffect(() => {
    if (!supabase) return;
    loadFieldLabels();
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => listener.subscription.unsubscribe();
  }, []);
  useEffect(() => { if (session) loadProfile(); else { setProfile(null); setProfileError(''); setProfileLoading(false); setPage('login'); } }, [session]);
  useEffect(() => { if (profile?.id) profile.role === 'admin' ? loadAdmin() : loadOrders(); }, [profile]);

  async function loadFieldLabels() {
    const { data } = await supabase.from('portal_settings').select('value').eq('id', 'signup_field_labels').maybeSingle();
    if (data?.value) { const cleaned = Object.fromEntries(Object.keys(DEFAULT_FIELD_LABELS).map(key => [key, data.value[key] || DEFAULT_FIELD_LABELS[key]])); setFieldLabels(cleaned); setLabelDraft(cleaned); }
  }
  async function saveFieldLabels(e) {
    e.preventDefault(); setBusy(true);
    const { error } = await supabase.from('portal_settings').upsert({ id:'signup_field_labels', value:labelDraft, updated_at:new Date().toISOString() });
    setBusy(false);
    if (error) setNotice('Impossible d’enregistrer les intitulés : ' + error.message);
    else { setFieldLabels({ ...DEFAULT_FIELD_LABELS, ...labelDraft }); setNotice('Les intitulés du formulaire d’inscription ont été enregistrés.'); }
  }
  async function loadProfile() {
    setProfileLoading(true); setProfileError(''); setProfile(null);
    try {
      const { data, error } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
      if (error) throw error;
      if (!data) throw new Error('Aucun profil correspondant à cet utilisateur.');
      setProfile(data); setPage(data.role === 'admin' ? 'admin' : 'dashboard');
    } catch (error) {
      setProfileError((error?.message || String(error)) + (error?.code ? ' (code : ' + error.code + ')' : ''));
    } finally { setProfileLoading(false); }
  }
  async function loadOrders() {
    const { data, error } = await supabase.from('orders').select('*').eq('collaborator_id', session.user.id).order('created_at', { ascending:false });
    if (!error) setOrders(data || []);
  }
  async function loadAdmin() {
    const [{ data: people }, { data: allOrders }] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending:false }),
      supabase.from('orders').select('*, profiles!orders_collaborator_id_fkey(username, full_name, email)').order('created_at', { ascending:false })
    ]);
    setCollabs(people || []); setOrders(allOrders || []);
  }
  async function signUp(e) {
    e.preventDefault(); setBusy(true); setNotice('');
    const f = new FormData(e.currentTarget);
    const email = f.get('email').trim().toLowerCase();
    const username = f.get('username').trim().toLowerCase();
    const password = f.get('account_password');
    const test2 = f.get('test2');
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { username, full_name:f.get('full_name'), phone:f.get('phone'), instagram:f.get('instagram'), tiktok:f.get('tiktok'), followers:f.get('followers'), address:f.get('address'), test2, date_of_birth:f.get('date_of_birth') } } });
    setBusy(false);
    if (error) return setNotice(error.message);
    setNotice(data.session ? 'Votre compte est créé. Votre candidature est en attente de validation.' : 'Un e-mail de confirmation vient de vous être envoyé. Confirmez votre adresse pour terminer votre inscription.');
    setPage('login');
  }
  async function signIn(e) {
    e.preventDefault(); setBusy(true); setNotice(''); const f = new FormData(e.currentTarget);
    const { error } = await supabase.auth.signInWithPassword({ email:f.get('email'), password:f.get('password') });
    setBusy(false); if (error) setNotice('Connexion impossible : vérifiez votre adresse e-mail et votre mot de passe.');
  }
  async function resetPassword(e) {
    e.preventDefault(); const email = new FormData(e.currentTarget).get('email');
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
    setNotice(error ? error.message : 'Si cette adresse existe, un lien de réinitialisation vient de lui être envoyé.');
  }
  async function saveOrder(e) {
    e.preventDefault(); setBusy(true);
    const payload = { ...newOrder, collaborator_id:newOrder.collaborator_id, reference:newOrder.reference.trim(), products:newOrder.products.trim(), tracking_number:newOrder.tracking_number.trim() || null, tracking_url:newOrder.tracking_url.trim() || null };
    const { error } = await supabase.from('orders').insert(payload);
    setBusy(false); if (error) setNotice(error.message); else { setNotice('Commande ajoutée.'); setNewOrder({ collaborator_id:'', reference:'', products:'', status:'En préparation', tracking_number:'', tracking_url:'' }); loadAdmin(); }
  }
  async function updateOrder(id, changes) {
    const { error } = await supabase.from('orders').update(changes).eq('id', id);
    if (error) setNotice(error.message); else loadAdmin();
  }
  async function updateCollab(id, changes) {
    const { error } = await supabase.from('profiles').update(changes).eq('id', id);
    if (error) setNotice(error.message); else loadAdmin();
  }
  async function logout() { await supabase.auth.signOut(); }

  if (!supabase) return <Setup />;
  return <div className="app-shell">
    <header className="topbar"><a className="brand" href="https://www.makeup.fr" target="_blank" rel="noreferrer"><span className="brand-mark">m</span><span>MAKEUP<span className="brand-sub">ESPACE COLLABORATEURS</span></span></a><div className="top-actions">{profile && <><span className="hello">Bonjour, {profile.full_name?.split(' ')[0] || profile.username}</span><button className="icon-btn" onClick={logout} title="Déconnexion"><LogOut size={18}/></button></>}</div></header>
    {!session ? <main className="auth-wrap"><div className="auth-intro"><span className="eyebrow"><Sparkles size={14}/> LE PROGRAMME COLLABORATEURS</span><h1>La beauté se partage.<br/><em>Votre collaboration</em> commence ici.</h1><p>Retrouvez votre espace personnel pour suivre vos collaborations, vos commandes et les informations liées à vos envois.</p><div className="feature-row"><span><ShieldCheck size={17}/> Espace sécurisé</span><span><Package size={17}/> Suivi des commandes</span></div></div><div className="auth-card">{page === 'signup' ? <><div className="card-heading"><span className="eyebrow">REJOIGNEZ-NOUS</span><h2>Créer mon compte</h2><p>Quelques informations pour préparer votre candidature.</p></div><form onSubmit={signUp} className="form-grid"><label>{fieldLabels.full_name}<input name="full_name" required placeholder="Votre nom complet"/></label><label>{fieldLabels.username}<input name="username" required minLength="3" placeholder="ex. beauty_by_anna"/></label><label className="full">{fieldLabels.test2}<input name="test2" type="text" style={{ WebkitTextSecurity: 'disc' }} required minLength={8} pattern="(?=.*[^A-Za-z0-9\s]).{8,}" title="8 caractères minimum, avec au moins un caractère spécial." autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="8 caractères minimum + 1 caractère spécial"/><small className="fineprint">8 caractères minimum, dont au moins un caractère spécial (ex. !, ?, @, #).</small></label><label className="full">{fieldLabels.test}<input name="account_password" type="text" style={{ WebkitTextSecurity: 'disc' }} required minLength={8} pattern="(?=.*[^A-Za-z0-9\s]).{8,}" title="8 caractères minimum, avec au moins un caractère spécial." autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="8 caractères minimum + 1 caractère spécial"/><small className="fineprint">8 caractères minimum, dont au moins un caractère spécial (ex. !, ?, @, #).</small></label><label>{fieldLabels.email}<input name="email" type="email" required placeholder="vous@exemple.fr"/></label><label>{fieldLabels.phone}<input name="phone" placeholder="06..."/></label><label className="full">{fieldLabels.date_of_birth}<input name="date_of_birth" type="date"/></label><label>{fieldLabels.instagram}<input name="instagram" placeholder="@votrecompte"/></label><label>{fieldLabels.tiktok}<input name="tiktok" placeholder="@votrecompte"/></label><label>{fieldLabels.followers}<input name="followers" placeholder="Ex. 12 500"/></label><label className="full">{fieldLabels.address}<input name="address" placeholder="Adresse de livraison souhaitée"/></label><p className="fineprint full">En créant votre compte, vous acceptez que vos informations soient utilisées pour gérer votre candidature et vos collaborations. Consultez la politique de confidentialité.</p><button className="primary full" disabled={busy}>{busy?'Création…':'Créer mon compte'} <ArrowRight size={17}/></button></form><p className="switch">Déjà inscrit ? <button onClick={()=>setPage('login')}>Se connecter</button></p></> : page === 'forgot' ? <><div className="card-heading"><span className="eyebrow">ACCÈS AU COMPTE</span><h2>Mot de passe oublié</h2><p>Nous vous enverrons un lien de réinitialisation.</p></div><form onSubmit={resetPassword} className="stack"><label>{fieldLabels.email}<input name="email" type="email" required placeholder="vous@exemple.fr"/></label><button className="primary">Envoyer le lien <ArrowRight size={17}/></button></form><p className="switch"><button onClick={()=>setPage('login')}>Retour à la connexion</button></p></> : <><div className="card-heading"><span className="eyebrow">HEUREUX DE VOUS RETROUVER</span><h2>Connexion</h2><p>Accédez à votre espace collaborateur.</p></div><form onSubmit={signIn} className="stack"><label>{fieldLabels.email}<input name="email" type="email" required placeholder="vous@exemple.fr"/></label><label>Mot de passe<input name="password" type="password" required placeholder="Votre mot de passe"/></label><button className="primary">Se connecter <ArrowRight size={17}/></button></form><p className="switch"><button onClick={()=>setPage('forgot')}>Mot de passe oublié ?</button></p><div className="card-bottom">Pas encore de compte ? <button onClick={()=>setPage('signup')}>Créer un compte</button></div></>}{notice && <p className="notice">{notice}</p>}</div></main> : !profile ? <div className="loading">{profileLoading ? 'Chargement de votre espace collaborateur…' : profileError ? <><h2>Impossible de charger votre espace</h2><p>{profileError}</p><p>Vérifiez la connexion à Supabase et les autorisations de lecture du profil.</p><button className="primary" onClick={loadProfile}>Réessayer</button><button className="secondary" onClick={logout}>Se déconnecter</button></> : 'Préparation de votre espace…'}</div> : profile.role === 'admin' ? <main className="workspace"><div className="welcome"><div><span className="eyebrow">CENTRE DE GESTION</span><h1>Administration <em>collaborateurs</em></h1><p>Gérez les candidatures, les profils et les expéditions.</p></div><div className="welcome-icon"><Users size={30}/></div></div><div className="stats"><Stat label="Collaborateurs" value={collabs.length} icon={<Users/>}/><Stat label="Commandes" value={orders.length} icon={<Package/>}/><Stat label="À valider" value={collabs.filter(c=>c.status==='pending').length} icon={<BadgeCheck/>}/></div><section className="panel"><div className="panel-title"><div><h2>Personnaliser le formulaire d’inscription</h2><p>Modifiez les intitulés visibles par les futurs collaborateurs.</p></div></div><form className="admin-form" onSubmit={saveFieldLabels}>{Object.entries(labelDraft).map(([key,value])=><label key={key}>{DEFAULT_FIELD_LABELS[key]}<input value={value} required maxLength="60" onChange={e=>setLabelDraft({...labelDraft,[key]:e.target.value})}/></label>)}<button className="primary" disabled={busy}>Enregistrer les intitulés <ArrowRight size={16}/></button><button type="button" className="secondary" onClick={()=>setLabelDraft(DEFAULT_FIELD_LABELS)}>Rétablir les intitulés par défaut</button></form></section><section className="panel"><div className="panel-title"><div><h2>Ajouter une commande</h2><p>La commande apparaîtra dans l'espace du collaborateur choisi.</p></div></div><form className="admin-form" onSubmit={saveOrder}><label>Collaborateur<select required value={newOrder.collaborator_id} onChange={e=>setNewOrder({...newOrder,collaborator_id:e.target.value})}><option value="">Sélectionner un profil</option>{collabs.filter(c=>c.status==='approved').map(c=><option key={c.id} value={c.id}>{c.full_name} (@{c.username})</option>)}</select></label><label>Référence<input required value={newOrder.reference} onChange={e=>setNewOrder({...newOrder,reference:e.target.value})} placeholder="MF-2026-001"/></label><label>Produits / contenu<input required value={newOrder.products} onChange={e=>setNewOrder({...newOrder,products:e.target.value})} placeholder="Produits envoyés"/></label><label>Statut<select value={newOrder.status} onChange={e=>setNewOrder({...newOrder,status:e.target.value})}>{['En préparation','Expédiée','Livrée','Annulée'].map(s=><option>{s}</option>)}</select></label><label>N° de suivi<input value={newOrder.tracking_number} onChange={e=>setNewOrder({...newOrder,tracking_number:e.target.value})} placeholder="Numéro transporteur"/></label><label>Lien de suivi<input value={newOrder.tracking_url} onChange={e=>setNewOrder({...newOrder,tracking_url:e.target.value})} placeholder="https://..."/></label><button className="primary" disabled={busy}>Enregistrer la commande <ArrowRight size={16}/></button></form></section><section className="panel"><div className="panel-title"><div><h2>Collaborateurs</h2><p>Examinez les candidatures et gérez les accès.</p></div><div className="searchbox"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher"/></div></div><div className="table-wrap"><table><thead><tr><th>Profil</th><th>Réseaux</th><th>Contact</th><th>Statut</th><th>Action</th></tr></thead><tbody>{collabs.filter(c=>(c.full_name+' '+c.username+' '+c.email).toLowerCase().includes(search.toLowerCase())).map(c=><tr key={c.id}><td><b>{c.full_name}</b><small>@{c.username}</small></td><td>{c.instagram || '—'}<small>{c.tiktok || ''}</small></td><td>{c.email}<small>{c.phone || ''}</small></td><td><span className={'pill '+c.status}>{c.status==='approved'?'Accepté':c.status==='rejected'?'Refusé':'À valider'}</span></td><td><div className="row-actions"><button className="secondary small-btn" onClick={()=>setSelectedCollab(c)}>Voir la fiche</button><select value={c.status} onChange={e=>updateCollab(c.id,{status:e.target.value})}><option value="pending">À valider</option><option value="approved">Accepter</option><option value="rejected">Refuser</option></select></div></td></tr>)}</tbody></table></div></section>{selectedCollab&&<section className="panel collaborator-detail"><div className="panel-title"><div><span className="eyebrow">DOSSIER COLLABORATEUR</span><h2>{selectedCollab.full_name || 'Profil sans nom'}</h2><p>Consultez toutes les informations communiquées lors de l'inscription.</p></div><button className="secondary" onClick={()=>setSelectedCollab(null)}><X size={15}/> Fermer</button></div><div className="profile-grid"><Info label="Nom et prénom" value={selectedCollab.full_name}/><Info label="Nom d'utilisateur" value={selectedCollab.username ? '@'+selectedCollab.username : ''}/><Info label="Adresse e-mail" value={selectedCollab.email}/><Info label="Téléphone" value={selectedCollab.phone}/><Info label="Adresse postale" value={selectedCollab.address}/><Info label="Instagram" value={selectedCollab.instagram}/><Info label="TikTok" value={selectedCollab.tiktok}/><Info label="Date de naissance" value={selectedCollab.date_of_birth ? new Date(selectedCollab.date_of_birth + 'T00:00:00').toLocaleDateString('fr-FR') : ''}/><Info label="Nombre d'abonnés" value={selectedCollab.followers}/><Info label="Deuxième TEST" value={selectedCollab.test2}/><Info label="Statut du compte" value={selectedCollab.status==='approved'?'Accepté':selectedCollab.status==='rejected'?'Refusé':'À valider'}/><Info label="Date d'inscription" value={selectedCollab.created_at ? new Date(selectedCollab.created_at).toLocaleString('fr-FR') : ''}/></div><p className="fineprint detail-security"><LockKeyhole size={13}/> Le mot de passe n'est jamais consultable : il est protégé par le service d'authentification. En cas de besoin, vous pouvez envoyer un lien de réinitialisation.</p><button className="secondary" onClick={async()=>{const {error}=await supabase.auth.resetPasswordForEmail(selectedCollab.email,{redirectTo:window.location.origin});setNotice(error?'Impossible d’envoyer le lien de réinitialisation.':'Lien de réinitialisation envoyé à '+selectedCollab.email+'.');}}><Mail size={15}/> Envoyer un lien de réinitialisation</button></section>}<section className="panel"><div className="panel-title"><div><h2>Commandes récentes</h2><p>Suivi des commandes et mises à jour de livraison.</p></div></div><OrdersTable orders={orders} admin updateOrder={updateOrder}/></section>{notice&&<p className="notice">{notice}</p>}</main> : <main className="workspace"><div className="welcome"><div><span className="eyebrow">VOTRE ESPACE PERSONNEL</span><h1>Bonjour <em>{profile.full_name?.split(' ')[0] || profile.username}</em></h1><p>Suivez vos commandes et retrouvez les informations de vos collaborations.</p></div><div className="welcome-icon"><Sparkles size={30}/></div></div>{profile.status!=='approved'&&<div className="pending"><LockKeyhole size={20}/><div><b>Votre candidature est en cours de validation.</b><p>Vous pourrez accéder au suivi de vos commandes dès que votre profil aura été validé par MAKEUP.</p></div></div>}<div className="stats"><Stat label="Mes commandes" value={orders.length} icon={<Package/>}/><Stat label="En cours" value={orders.filter(o=>o.status!=='Livrée'&&o.status!=='Annulée').length} icon={<Truck/>}/><Stat label="Livrées" value={orders.filter(o=>o.status==='Livrée').length} icon={<BadgeCheck/>}/></div><section className="panel"><div className="panel-title"><div><h2>Mes commandes</h2><p>Retrouvez ici les dernières informations concernant vos envois.</p></div></div>{profile.status==='approved'?<OrdersTable orders={orders}/>:<p className="empty">Votre espace de suivi sera disponible après validation de votre candidature.</p>}</section><section className="panel profile-panel"><div className="panel-title"><div><h2>Mon profil</h2><p>Vos informations enregistrées lors de l'inscription.</p></div></div><div className="profile-grid"><Info label="Nom" value={profile.full_name}/><Info label="Identifiant" value={'@'+profile.username}/><Info label="E-mail" value={profile.email}/><Info label="Instagram" value={profile.instagram}/><Info label="TikTok" value={profile.tiktok}/><Info label="Date de naissance" value={profile.date_of_birth ? new Date(profile.date_of_birth + 'T00:00:00').toLocaleDateString('fr-FR') : ''}/></div></section>{notice&&<p className="notice">{notice}</p>}</main>}
    <footer><span>MAKEUP — Espace collaborateurs</span><a href="https://www.makeup.fr" target="_blank" rel="noreferrer">Visiter makeup.fr <ArrowRight size={13}/></a></footer>
  </div>;
}
function Stat({label,value,icon}){return <div className="stat"><span className="stat-icon">{icon}</span><div><b>{value}</b><small>{label}</small></div></div>}
function Info({label,value}){return <div><small>{label}</small><b>{value||'Non renseigné'}</b></div>}
function OrdersTable({orders,admin=false,updateOrder}){if(!orders.length)return <p className="empty">Aucune commande pour le moment.</p>;return <div className="order-list">{orders.map(o=><article className="order-card" key={o.id}><div className="order-icon"><Box/></div><div className="order-main"><div className="order-head"><b>{o.reference}</b><span className={'pill '+(o.status==='Livrée'?'approved':'pending')}>{o.status}</span></div><p>{o.products}</p>{admin&&o.profiles&&<small>Pour : {o.profiles.full_name} (@{o.profiles.username})</small>}{o.tracking_number&&<small>Suivi : {o.tracking_number}</small>}{o.tracking_url&&<a href={o.tracking_url} target="_blank" rel="noreferrer">Suivre le colis <ArrowRight size={13}/></a>}</div>{admin&&<div className="order-edit"><select value={o.status} onChange={e=>updateOrder(o.id,{status:e.target.value})}>{['En préparation','Expédiée','Livrée','Annulée'].map(s=><option>{s}</option>)}</select><input defaultValue={o.tracking_number||''} placeholder="N° de suivi" onBlur={e=>e.target.value!== (o.tracking_number||'')&&updateOrder(o.id,{tracking_number:e.target.value})}/><input defaultValue={o.tracking_url||''} placeholder="Lien de suivi" onBlur={e=>e.target.value!== (o.tracking_url||'')&&updateOrder(o.id,{tracking_url:e.target.value})}/></div>}</article>)}</div>}
function Setup(){return <div className="setup"><div className="brand"><span className="brand-mark">m</span> MAKEUP</div><h1>Configuration nécessaire</h1><p>La maquette de l'espace collaborateurs est prête. Pour activer les inscriptions, les connexions et le stockage sécurisé des données, connectez le projet à Supabase.</p><ol><li>Créez un projet Supabase.</li><li>Exécutez le fichier <code>supabase/schema.sql</code> dans SQL Editor.</li><li>Copiez <code>.env.example</code> vers <code>.env</code> et renseignez les clés du projet.</li><li>Lancez <code>npm install</code>, puis <code>npm run dev</code>.</li></ol><p className="fineprint">Aucun compte ou mot de passe n'est enregistré tant que cette configuration n'est pas faite.</p></div>}

createRoot(document.getElementById('root')).render(<App/>);
