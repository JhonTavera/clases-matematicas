(function(root){
  'use strict';
  // This is a record for the learning experience, not a secure exam backend.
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
      entries.set(item.level,{level:item.level,attempts:Number.isInteger(item.attempts)&&item.attempts>0?item.attempts:1,first,last});
    }
    return [...entries.values()].sort((a,b)=>a.level-b.level);
  }
  function record(history,level,outcome){
    const entries=normalize(history),value=outcome?.valid?decision(outcome.result,level):null;
    if(!Number.isInteger(level)||level<0||level>2||!value)return entries;
    const old=entries.find(item=>item.level===level);
    if(old){old.attempts++;old.last=value;}
    else entries.push({level,attempts:1,first:{...value},last:value});
    return entries.sort((a,b)=>a.level-b.level);
  }
  function canReview(state){
    if(!state?.last?.valid)return false;
    const entries=normalize(state.history);
    // A closed company also ends this run. Only submitted cases are reviewed.
    return entries.length>0&&(state.bank<=0||entries.some(item=>item.level===2));
  }
  const api={normalize,record,canReview};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PortAssessment=api;
})(typeof globalThis!=='undefined'?globalThis:this);
