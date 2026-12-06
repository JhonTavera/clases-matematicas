(function(root){
  'use strict';
  // This is a record for the learning experience, not a secure exam backend.
  const E=typeof module!=='undefined'&&module.exports?require('./model.js'):root.InventoryGame;
  const HINT_COST=3000;
  const limits=[12000,1800,14400];
  function decision(value,level){
    if(!value||!Number.isInteger(value.q)||value.q<1||value.q>limits[level]||!Number.isFinite(value.percent)||value.percent<0||value.percent>50)return null;
    return {q:value.q,percent:value.percent};
  }
  function normalize(history){
    if(!Array.isArray(history))return [];
    const entries=new Map();
    for(const item of history){
      if(!item||!Number.isInteger(item.level)||item.level<0||item.level>2||entries.has(item.level))continue;
      const first=decision(item.first,item.level),last=decision(item.last,item.level);
      if(!first||!last)continue;
      const attempts=Number.isInteger(item.attempts)&&item.attempts>0?item.attempts:1;
      const at=n=>Number.isInteger(n)&&n>0&&n<=attempts?n:null;
      const hintAt=at(item.hint?.afterAttempt);
      entries.set(item.level,{level:item.level,attempts,first,last,hint:hintAt?{cost:HINT_COST,afterAttempt:hintAt}:null,solutionAfterAttempt:at(item.solutionAfterAttempt)});
    }
    return [...entries.values()].sort((a,b)=>a.level-b.level);
  }
  function record(history,level,outcome){
    const entries=normalize(history),value=outcome?.valid?decision(outcome.result,level):null;
    if(!Number.isInteger(level)||level<0||level>2||!value)return entries;
    const old=entries.find(item=>item.level===level);
    if(old){old.attempts++;old.last=value;}
    else entries.push({level,attempts:1,first:{...value},last:value,hint:null,solutionAfterAttempt:null});
    return entries.sort((a,b)=>a.level-b.level);
  }
  function canReview(state){
    if(!state?.last?.valid)return false;
    const entries=normalize(state.history);
    // A closed company also ends this run. Only submitted cases are reviewed.
    return entries.length>0&&(state.bank<=0||entries.some(item=>item.level===2));
  }
  function hintCost(history,level){return normalize(history).find(item=>item.level===level)?.hint?.cost||0;}
  function hintStatus(state){
    const entry=normalize(state.history).find(item=>item.level===state.level);
    if(entry?.hint)return {owned:true,eligible:true,canBuy:false,reason:''};
    if(entry?.solutionAfterAttempt)return {owned:false,eligible:false,canBuy:false,reason:''};
    if(!entry||!state.last?.valid||state.bank<=0)return {owned:false,eligible:false,canBuy:false,reason:''};
    const scenario=E.scenarios[state.level],first=E.evaluate(scenario,entry.first.q,entry.first.percent);
    const eligible=E.grade(scenario,first).tier!=='win'&&state.last.stars<3;
    const affordable=Number.isFinite(state.bank)&&state.bank>HINT_COST&&Number.isFinite(state.baseBank)&&state.baseBank>HINT_COST;
    return {owned:false,eligible,canBuy:eligible&&affordable,reason:eligible&&!affordable?'Necesitas conservar un fondo positivo al pagar la pista y al volver al inicio del contrato.':''};
  }
  function purchaseHint(state){
    const status=hintStatus(state);
    if(!status.canBuy)return {valid:false,error:status.owned?'Esta pista ya está pagada.':status.reason||'La pista se ofrece después de un intento sin la mejor puntuación.'};
    const history=normalize(state.history),entry=history.find(item=>item.level===state.level);
    entry.hint={cost:HINT_COST,afterAttempt:entry.attempts};
    return {valid:true,state:{...state,history,bank:state.bank-HINT_COST}};
  }
  function recordSolution(history,level){
    const entries=normalize(history),entry=entries.find(item=>item.level===level);
    if(entry&&!entry.solutionAfterAttempt)entry.solutionAfterAttempt=entry.attempts;
    return entries;
  }
  function report(history){
    const rows=normalize(history).map(entry=>{
      const s=E.scenarios[entry.level];
      return {...entry,firstProfit:E.evaluate(s,entry.first.q,entry.first.percent).profit,profit:E.evaluate(s,entry.last.q,entry.last.percent).profit,maxProfit:E.optimal(s).profit};
    });
    const sum=key=>rows.reduce((total,row)=>total+row[key],0);
    return {rows,complete:rows.length===3,firstProfit:sum('firstProfit'),profit:sum('profit'),maxProfit:sum('maxProfit'),attempts:sum('attempts'),hintCount:rows.filter(r=>r.hint).length,hintSpent:rows.reduce((n,r)=>n+(r.hint?.cost||0),0),aidedContracts:rows.filter(r=>r.hint||r.solutionAfterAttempt).length};
  }
  const api={HINT_COST,normalize,record,canReview,hintCost,hintStatus,purchaseHint,recordSolution,report};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PortAssessment=api;
})(typeof globalThis!=='undefined'?globalThis:this);
