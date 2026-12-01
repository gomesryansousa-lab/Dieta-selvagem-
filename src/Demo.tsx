import { useState } from 'react';
import './demo.css';

const days = [
  { title:'Organizando sua alimentação', chapter:'Comece pela despensa', intro:'Abra a despensa e escolha um ingrediente que você já tem. Planeje uma refeição em torno dele antes de escrever sua lista de compras.', challenge:'Escolha três ingredientes que já tem em casa.', recipe:'Cuscuz com ovos e tomate', items:['½ xícara de flocão de milho','2 ovos','1 tomate','1 colher de chá de azeite'], steps:['Misture o flocão com ¼ de xícara de água e deixe descansar por 10 minutos.','Cozinhe o flocão na cuscuzeira por cerca de 10 minutos a partir da formação de vapor.','Pique o tomate, refogue no azeite, junte os ovos batidos e mexa até firmarem. Sirva sobre o cuscuz.'], time:'25 min', swap:'Use cebola refogada no lugar do tomate.' },
  { title:'Conhecendo os alimentos naturais', chapter:'Observe o que está na feira', intro:'Escolha uma fruta da estação e compare o preço por quilo com o de outra variedade. Repare na textura e no aroma para decidir qual levar para casa.', challenge:'Escolha uma fruta da estação para o próximo lanche.', recipe:'Banana dourada com aveia', items:['1 banana','2 colheres de sopa de aveia em flocos','1 pitada de canela'], steps:['Corte a banana ao meio no sentido do comprimento.','Doure as metades em uma frigideira antiaderente em fogo baixo, virando uma vez.','Toste a aveia por um minuto na mesma frigideira e polvilhe sobre a banana junto com a canela.'], time:'8 min', swap:'Se tiver mamão maduro, sirva em cubos com a aveia tostada.' },
  { title:'Construindo refeições equilibradas', chapter:'Monte um prato com o que tem', intro:'Escolha uma base, uma leguminosa e um vegetal para a próxima refeição. Arroz, feijão e couve são uma combinação simples e fácil de adaptar ao que estiver disponível.', challenge:'Monte um prato com três ingredientes de grupos diferentes.', recipe:'Arroz com feijão e couve ao alho', items:['½ xícara de arroz cozido','½ xícara de feijão cozido com caldo','2 folhas de couve','1 dente de alho','1 colher de chá de azeite'], steps:['Aqueça o feijão e o arroz em panelas separadas, mexendo até ficarem bem quentes.','Retire os talos mais grossos da couve, lave as folhas e corte em tiras finas.','Doure o alho picado no azeite, junte a couve e mexa por dois minutos. Sirva com o arroz e o feijão.'], time:'12 min', swap:'Substitua a couve por repolho fatiado.' }
];
type Page = 'jornada' | 'receita' | 'lista' | 'água';

export default function Demo({onBack}:{onBack:()=>void}){
  const [stage,setStage] = useState(0);
  const [goal,setGoal] = useState('Organizar minhas refeições');
  const [pace,setPace] = useState('Até 15 minutos');
  const [page,setPage] = useState<Page>('jornada');
  const [day,setDay] = useState(0);
  const [done,setDone] = useState<number[]>([]);
  const [water,setWater] = useState(0);
  const [items,setItems] = useState<{name:string;checked:boolean}[]>([]);
  const [newItem,setNewItem] = useState('');
  const [notice,setNotice] = useState('');
  const data=days[day];
  function addItems(names:string[]){
    setItems(prev=>[...prev,...Array.from(new Set(names)).filter(name=>!prev.some(item=>item.name===name)).map(name=>({name,checked:false}))]);
  }
  return <main className="ds-demo">
    <div className="ds-demo-wrap">
    <header className="ds-demo-top"><button onClick={onBack}>‹ Voltar ao acesso</button><span>Demonstração</span></header>
    {stage<3 ? <section className="ds-demo-card">
      <div className="ds-demo-photo" role="img" aria-label="Ingredientes naturais sobre uma mesa de madeira"/>
      <div className="ds-demo-pad">
      <small>ETAPA {stage+1} DE 3</small>
      <h1>{['Bem-vindo à Dieta Selvagem','Qual é seu objetivo?','Quanto tempo tem para cozinhar?'][stage]}</h1>
      {stage===0 ? <p>Explore três dias de exemplo, prepare uma receita e experimente organizar suas compras. Os registros desta demonstração duram apenas enquanto ela estiver aberta.</p> :
        <fieldset><legend className="ds-sr">Escolha uma opção</legend>{(stage===1?['Organizar minhas refeições','Variar os ingredientes','Cozinhar mais em casa']:['Até 15 minutos','De 15 a 30 minutos','Mais de 30 minutos']).map(v=><label key={v}><input type="radio" name="demo-choice" checked={(stage===1?goal:pace)===v} onChange={()=>stage===1?setGoal(v):setPace(v)}/> {v}</label>)}</fieldset>}
      <button className="ds-primary" onClick={()=>setStage(stage+1)}>{stage===2?'Iniciar minha jornada':'Continuar'}</button>
      {stage>0 && <button className="ds-link" onClick={()=>setStage(stage-1)}>Etapa anterior</button>}
      </div></section> : <>
      <nav className="ds-tabs" aria-label="Ferramentas de demonstração">{(['jornada','receita','lista','água'] as Page[]).map(p=><button key={p} aria-current={page===p?'page':undefined} onClick={()=>{setPage(p);setNotice('')}}>{p==='lista'?'Compras':p.charAt(0).toUpperCase()+p.slice(1)}</button>)}</nav>
      <section className="ds-demo-card"><div className="ds-demo-pad">
      {page==='jornada' && <>
        <small>JORNADA DE 30 DIAS · AMOSTRA</small><h1>De volta às origens</h1>
        <p>{goal} · {pace}</p><progress aria-label="Dias de exemplo concluídos" max={3} value={done.length}/><p>{done.length} de 3 dias de exemplo concluídos</p>
        <div className="ds-chips">{days.map((_,i)=><button key={i} aria-pressed={day===i} onClick={()=>setDay(i)}>Dia {i+1}{done.includes(i)?' ✓':''}</button>)}</div>
        <h2>{data.title}</h2><h3>{data.chapter}</h3><p>{data.intro}</p>
        <blockquote><small>DESAFIO DO DIA</small><p>{data.challenge}</p></blockquote>
        <button className="ds-secondary" onClick={()=>setPage('receita')}>Ver receita do dia</button>
        <button className="ds-primary" onClick={()=>setDone(prev=>prev.includes(day)?prev.filter(d=>d!==day):[...prev,day])}>{done.includes(day)?'Desmarcar dia concluído':'Concluir meu dia'}</button>
      </>}
      {page==='receita' && <><small>RECEITA DO DIA {day+1}</small><h1>{data.recipe}</h1><p>{data.time} · 1 porção</p><h2>Ingredientes</h2><ul>{data.items.map(x=><li key={x}>{x}</li>)}</ul><h2>Preparo</h2><ol>{data.steps.map(x=><li key={x}>{x}</li>)}</ol><blockquote><small>SUBSTITUIÇÃO</small><p>{data.swap}</p></blockquote><button className="ds-primary" onClick={()=>{addItems(data.items);setNotice('Ingredientes incluídos na sua lista.')}}>Adicionar ingredientes à lista</button><p role="status">{notice}</p></>}
      {page==='lista' && <><small>ORGANIZAÇÃO</small><h1>Lista de compras</h1><form onSubmit={e=>{e.preventDefault();if(newItem.trim())addItems([newItem.trim()]);setNewItem('')}}><label htmlFor="ds-item">Adicionar ingrediente</label><div className="ds-row"><input id="ds-item" maxLength={120} value={newItem} placeholder="Ex.: 2 tomates" onChange={e=>setNewItem(e.target.value)}/><button className="ds-secondary" disabled={!newItem.trim()}>Adicionar</button></div></form>
      {!items.length && <p>Sua lista está vazia. Adicione um ingrediente ou use o botão na receita do dia.</p>}{items.map((x,i)=><div className="ds-row ds-item" key={x.name}><label><input type="checkbox" checked={x.checked} onChange={()=>setItems(items.map((item,j)=>i===j?{...item,checked:!item.checked}:item))}/>{x.name}</label><button aria-label={'Remover '+x.name} onClick={()=>setItems(items.filter((_,j)=>j!==i))}>Remover</button></div>)}</>}
      {page==='água' && <><small>HIDRATAÇÃO</small><h1>Meu registro de água</h1><p>Registre o volume do copo ou da garrafa que você acabou de beber.</p><output className="ds-total" aria-live="polite">{water} ml</output><div className="ds-chips">{[200,300,500].map(v=><button key={v} onClick={()=>setWater(prev=>prev+v)}>+ {v} ml</button>)}</div>{water>0&&<button className="ds-link" onClick={()=>setWater(0)}>Limpar registro de exemplo</button>}</>}
      </div></section></>}
    </div></main>;
}
