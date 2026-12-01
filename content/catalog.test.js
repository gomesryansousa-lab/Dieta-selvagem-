import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const catalog=JSON.parse(await readFile(new URL('./catalog.json',import.meta.url),'utf8'));
test('Cada um dos 30 dias aponta para quatro receitas distintas na ordem das refeições',()=>{
 const {items:recipes}=catalog.receitas,{items:days}=catalog.jornada;
 assert.equal(recipes.length,120);
 assert.equal(days.length,30);
 assert.equal(new Set(recipes.map(r=>r.id)).size,120);
 assert.equal(new Set(recipes.map(r=>r.title)).size,120);
 const names=new Map(recipes.map(r=>[r.title,r]));
 const referenced=days.flatMap(d=>d.meals);
 assert.equal(new Set(referenced).size,120);
 for(const day of days){
  assert.deepEqual(day.meals.map(name=>names.get(name)?.category),['Café da manhã','Almoço','Lanche','Jantar']);
  assert.ok(day.challenge);
 }
 for(const r of recipes){
  assert.ok(r.minutes>0&&r.steps.length&&r.ingredients.length&&r.swap&&r.allergens);
 }
});
test('Todos os documentos enviados para revisão mantêm IDs estáveis e status explícito',()=>{
 const all=Object.values(catalog).flatMap(({items})=>items);
 assert.equal(new Set(all.map(i=>i.id)).size,all.length);
 assert.ok(all.every(i=>['approved','pending'].includes(i.reviewStatus)));
 assert.equal(catalog.guia.items.length,8);
 assert.equal(catalog.elixires.items.length,30);
});
