import {useEffect,useState} from 'react';
import './education.css';

type Item={
 id:string;title:string;body:string;category?:string;minutes?:number;
 ingredients?:string[];steps?:string[];meals?:string[];challenge?:string;
 swap?:string;source?:string;allergens?:string;image?:string;budget?:boolean;protein?:boolean;
};
type Content={title:string;items:Item[]};
type Props={plan:string;modules:string[];onPrivate:()=>void;onLogout:()=>void};
type Action={kind:string;key:string;value:Record<string,unknown>};
const names:Record<string,string>={
 guia:'Guia definitivo',jornada:'Jornada de 30 dias',receitas:'Receitas naturais',pos:'Os 10 Pós Selvagens',
 vitalidade:'Código da Vitalidade',elixires:'Elixires ancestrais',treinamento:'Treinamento Selvagem',
};
const descriptions:Record<string,string>={
 guia:'Os fundamentos da alimentação natural.',jornada:'Uma prática para cada dia.',receitas:'Ideias para as quatro refeições do dia.',
 pos:'Conheça os ingredientes e seus usos.',vitalidade:'Nutrientes e hábitos do dia a dia.',elixires:'Bebidas para preparar em casa.',treinamento:'Movimento que cabe na sua rotina.',
};
const clean=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function shopping(line:string,id:string,index:number):Action{
 const split=line.split(/\s+de\s+/);
 const name=split.length>1?split.slice(1).join(' de '):line,amount=split.length>1?split[0]:'';
 const groups=[['Carnes',/frango|carne|atum|sardinha|tilápia|patinho|peixe|lombo/],['Ovos',/ovo/],['Frutas',/banana|maçã|limão|laranja|goiaba|abacate|melancia|manga|pera|melão|mamão|abacaxi/],['Verduras',/couve|espinafre|repolho|salsa/],['Legumes',/tomate|cenoura|abóbora|abobrinha|pimentão|batata|quiabo|pepino|berinjela/],['Grãos e cereais',/arroz|feijão|grão-de-bico|aveia|lentilha|milho|flocão|fubá|macarrão/],['Sementes e castanhas',/linhaça|chia|gergelim|amendoim|nozes/],['Temperos',/azeite|óleo|alho|orégano|páprica|canela|cominho/]] as const;
 return {kind:'shopping',key:id+':'+index,value:{name,amount,group:groups.find(([,rx])=>rx.test(name))?.[0]||'Outros',checked:false}};
}
export default function Education({plan,modules,onPrivate,onLogout}:Props){
 const [page,pageSet]=useState('inicio'),[doc,docSet]=useState<Content|null>(null),[failure,fail]=useState(''),[attempt,retry]=useState(0);
 const [query,search]=useState(''),[category,filter]=useState(''),[quick,fast]=useState(false),[economy,econ]=useState(false),[protein,prot]=useState(false),[selected,pick]=useState(''),[wanted,want]=useState('');
 function go(p:string){if(p===page){pick('');return;}pageSet(p);docSet(null);pick('');fail('');search('');filter('');fast(false);econ(false);prot(false);want('');window.scrollTo(0,0);}
 useEffect(()=>{
  if(!names[page])return;
  const ctrl=new AbortController();
  (async()=>{try{
   const r=await fetch('/api/content?id='+encodeURIComponent(page),{credentials:'same-origin',cache:'no-store',signal:ctrl.signal});
   const data=await r.json();
   if(!r.ok||!Array.isArray(data.content?.items))throw Error(data.error||'Não foi possível carregar o módulo.');
   if(!ctrl.signal.aborted){docSet(data.content);fail('');}
  }catch(e){if(!ctrl.signal.aborted)fail(e instanceof Error?e.message:'Falha ao conectar.');}})();
  return ()=>ctrl.abort();
 },[page,attempt]);
 useEffect(()=>{if(doc&&wanted){pick(doc.items.find(i=>i.title===wanted)?.title||'');want('');}},[doc,wanted]);
 const allowed=Object.keys(names).filter(k=>modules.includes(k)),item=doc?.items.find(i=>i.title===selected);
 const dayNumber=page==='jornada'?Number(item?.title.match(/^Dia (\d+)/)?.[1]):0;
 function privateAction(actions:Action[]){sessionStorage.setItem('ds-pending',JSON.stringify(actions));onPrivate();}
 function complete(skipped=false){if(item)privateAction([{kind:'complete',key:dayNumber?'day:'+dayNumber:'lesson:'+item.id,value:{skipped}}]);}
 const cards=(ids:string[])=>ids.map(id=><button className="edu-card" key={id} onClick={()=>go(id)}><b>{names[id]}</b><span>{descriptions[id]}</span></button>);
 const matches=(doc?.items||[]).filter(x=>(!category||category===x.category)&&(!quick||(x.minutes||999)<=15)&&(!economy||x.budget)&&(!protein||x.protein)&&clean([x.title,...x.ingredients||[]].join(' ')).includes(clean(query)));
 return <section className="edu">
  <header className="edu-head"><b>DIETA SELVAGEM</b><button onClick={onLogout}>Sair</button></header>
  <main><div className="edu-crumb">{page==='inicio'?'Área de conteúdos':<button onClick={()=>item?pick(''):go('inicio')}>‹ {item?'Voltar ao módulo':'Voltar ao início'}</button>}<span>Plano {plan==='plus'?'Plus':'Essencial'}</span></div>
  <h1>{item?.title||(page==='inicio'?'Sua jornada':page==='modulos'?'Seus módulos':names[page])}</h1>
  {page==='inicio'&&<>{allowed.includes('guia')&&<div className="edu-feature"><small>GUIA DEFINITIVO</small><h2>De volta às origens</h2><button onClick={()=>go('guia')}>Abrir guia</button></div>}<h2>Explore seu plano</h2><div className="edu-grid">{cards(allowed.filter(k=>k!=='guia'))}</div><button className="edu-private" onClick={onPrivate}>Abrir meu espaço pessoal</button></>}
  {page==='modulos'&&<div className="edu-grid">{cards(allowed)}</div>}
  {names[page]&&!doc&&!failure&&<p role="status">Carregando conteúdo…</p>}
  {failure&&<div role="alert"><p>{failure}</p><button onClick={()=>{fail('');retry(x=>x+1);}}>Tentar novamente</button></div>}
  {doc&&!item&&(doc.items.length===0?<p>O conteúdo deste módulo está em revisão editorial.</p>:<>
   <div className="edu-search"><input aria-label="Pesquisar no módulo" type="search" placeholder={page==='receitas'?'Buscar receita ou ingrediente':'Buscar neste módulo'} value={query} onChange={e=>search(e.target.value)}/>
   {doc.items.some(x=>x.category)&&<select aria-label="Filtrar por categoria" value={category} onChange={e=>filter(e.target.value)}><option value="">Todas as categorias</option>{[...new Set(doc.items.map(x=>x.category).filter(Boolean))].map(c=><option key={c}>{c}</option>)}</select>}
   {doc.items.some(x=>x.minutes)&&<label><input type="checkbox" checked={quick} onChange={e=>fast(e.target.checked)}/> Até 15 minutos</label>}
   {page==='receitas'&&<><label><input type="checkbox" checked={economy} onChange={e=>econ(e.target.checked)}/> Econômicas</label><label><input type="checkbox" checked={protein} onChange={e=>prot(e.target.checked)}/> Com ovos, carne, peixe ou feijão</label></>}</div>
   <ul className="edu-list">{matches.map((x,i)=><li key={x.id||i}><button onClick={()=>{pick(x.title);window.scrollTo(0,0);}}><small>{x.category||doc.title}{x.minutes?' · '+x.minutes+' min':''}</small><strong>{x.title}</strong></button></li>)}</ul>
   {!matches.length&&<p>Nenhum resultado para esta busca.</p>}</>)}
  {item&&<article>{item.image&&(/^https:\/\//.test(item.image)||item.image.startsWith('/images/'))&&<img className="edu-photo" src={item.image} alt={item.title} loading="lazy"/>}
   <small>{item.category}{item.minutes?' · '+item.minutes+' min de preparo ativo':''}</small><p>{item.body}</p>
   {item.ingredients&&<><h2>Ingredientes</h2><ul>{item.ingredients.map(x=><li key={x}>{x}</li>)}</ul></>}
   {item.steps&&<><h2>{item.ingredients?'Como preparar':'Na prática'}</h2><ol>{item.steps.map(x=><li key={x}>{x}</li>)}</ol></>}
   {item.meals&&<><h2>Refeições sugeridas</h2>{item.meals.map(x=><button className="edu-link" key={x} onClick={()=>{go('receitas');want(x);}}>{x}</button>)}</>}
   {item.challenge&&<p><strong>Desafio do dia</strong><br/>{item.challenge}</p>}
   {item.swap&&<p><strong>Alternativa econômica</strong><br/>{item.swap}</p>}
   {item.allergens&&<p><strong>Alergênicos a conferir</strong><br/>{item.allergens}</p>}
   {item.source&&/^https:\/\//.test(item.source)&&<p><a href={item.source} target="_blank" rel="noreferrer">Consultar referência</a></p>}
   <div className="edu-actions">{item.ingredients?<><button onClick={()=>privateAction([{kind:'favorite',key:item.id,value:{title:item.title}}])}>Favoritar receita</button><button onClick={()=>privateAction(item.ingredients!.map((line,i)=>shopping(line,item.id,i)))}>Adicionar à lista de compras</button></>:<><button onClick={()=>complete()}>{dayNumber?'Concluir meu dia':'Concluir conteúdo'}</button>{dayNumber>0&&<button onClick={()=>complete(true)}>Pular atividade</button>}</>}</div>
  </article>}</main>
  <nav aria-label="Navegação do aplicativo">{[['inicio','Início'],['jornada','Jornada'],['modulos','Módulos'],['mentor','Mentor IA'],['perfil','Perfil']].filter(([k])=>k!=='jornada'||allowed.includes(k)).map(([k,v])=><button key={k} aria-current={page===k?'page':undefined} onClick={()=>['mentor','perfil'].includes(k)?onPrivate():go(k)}>{v}</button>)}</nav>
 </section>;
}
