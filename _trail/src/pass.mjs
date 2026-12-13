// Every printed ticket has a different public code. Only a completed task advances the trail.
export const address='https://olegarhelos.github.io/skazka-12-mesyatsev/trail/go.html';
export const stage=(current,completed)=>completed===4?'won':current<0?'lobby':current===completed?'task':current<completed?'done':'early';
export function decode(value,stops,manual=false){
 if(manual)return stops.findIndex(z=>z.key===value);
 try{
   const u=new URL(value);
   if(u.origin+u.pathname!==address||u.username||u.password)return -1;
   return stops.findIndex(z=>z.key===u.searchParams.get('q'))
 }catch{return -1}
}
export function completedNumber(n){n=Number(n);return Number.isInteger(n)&&n>=0&&n<=4?n:0}
