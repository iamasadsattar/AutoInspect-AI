module.exports=async function run(call,pw){
let n=0
function check(ok,label){if(!ok)throw Error(label);n++}
const a={name:'buyer_a',pw},b={name:'buyer_b',pw},admin={name:'admin',pw}
let d={car:'Civic',price:3000000,repairs:50000,budget:3000000,fees:10000,todo:['Test drive'],panels:{Roof:'100 101 99',Boot:'100 100 100',Bonnet:'101 101 101',Door:'245 244 246'}}
check(!(await call('inspect',d)).reports,'anonymous')
check((await call('signup',admin)).error,'reserved admin')
let u=await call('signup',a)
check(u.name===a.name&&u.count===null,'signup')
check((await call('signup',a)).error,'duplicate')
check((await call('inspect',{...d,fees:-1},u.cookie)).error,'negative')
check((await call('inspect',{...d,panels:{}},u.cookie)).error,'empty')
let r=(await call('inspect',d,u.cookie)).reports[0]
check(r.total===3060000&&r.margin===-60000,'budget')
check(r.review.join()==='Door','review')
let v=await call('signup',b)
check(v.reports.length===0,'isolation')
check((await call('inspect',{...d,id:r.id},v.cookie)).error,'foreign update refused')
let revised=await call('inspect',{...d,id:r.id,car:'Revised'},u.cookie)
check(revised.updated.id===r.id&&revised.updated.car==='Revised','update in place')
check((await call('profile',{nickname:'Buyer',budget:120},u.cookie)).profile.budget===120,'settings')
check(!(await call('history',{},v.cookie)).profile,'private settings')
check((await call('profile',{nickname:'Buyer',budget:-10},u.cookie)).error,'invalid budget')
// Controlled perturbations test gauge behavior, not real paint authenticity.
let tp=0,fp=0,fn=0,tn=0
for(let baseline of [85,105,135,160,200]){
for(let delta of [0,.2,.35,1]){
let panels={},expected=delta>0
for(let i=0;i<6;i++){
let n=Math.round(baseline*(i===5?1+delta:1))+(i%3-1)
panels['P'+i]=[n-2,n,n+2].join(' ')
}
let result=(await call('inspect',{...d,id:r.id,panels},u.cookie)).updated
check(result.rows.length===6&&result.rows.every(row=>row.group),'structured gauge output')
for(let row of result.rows){
let actual=result.review.includes(row.name),positive=expected&&row.name==='P5'
if(positive)actual?tp++:fn++
else actual?fp++:tn++
}
}
}
console.log('Synthetic panel review counts',{tp,fp,tn,fn})
check(tp===10&&fn===5&&fp===0&&tn===105,'synthetic sensitivity baseline')
await call('inspect',{...d,id:r.id},u.cookie)
let ad=await call('login',admin)
check(ad.count===1&&!ad.reports.length,'admin')
await call('logout',{},u.cookie)
check(!(await call('history',{},u.cookie)).reports,'logout')
check((await call('login',{...a,pw:pw+'x'})).error,'wrong password')
check((await call('login',a)).reports.length===1,'history')
let again=await call('login',a)
await call('delete',{id:r.id},v.cookie)
check((await call('history',{},again.cookie)).reports.length===1,'owner isolation')
check((await call('delete',{id:r.id},again.cookie)).reports.length===0,'owner delete')
let other=(await call('inspect',{...d,skip:true,panels:{}},again.cookie)).reports[0]
check(other.base===null&&!other.rows.length,'no gauge')
check(r.rows[0].samples.length===3,'evidence retained')
check((await call('scan',{},again.cookie)).error,'fail closed')
check((await call('recover',{...a,code:'invalid'})).error,'invalid code')
let reset={name:a.name,pw:pw+'new',code:u.recoveryCode}
let fresh=await call('recover',reset)
check(fresh.name===a.name&&fresh.recoveryCode!==reset.code,'rotate code')
check(!(await call('history',{},again.cookie)).name,'revoke old sessions')
check((await call('recover',reset)).error,'no reuse')
check((await call('login',a)).error,'old password blocked')
check((await call('login',reset)).name===a.name,'new password')
check((await call('inspect',{...d,mileage:'-1'},fresh.cookie)).error,'negative mileage')
for(let j=0;j<50;j++)await call('inspect',{...d,car:'Car '+j},fresh.cookie)
let newest=await call('history',{},fresh.cookie)
check(newest.more&&newest.reports.length===50,'history page size')
let older=await call('older',{before:newest.reports[49].id},fresh.cookie)
check(!older.more&&older.reports.length===1&&older.reports[0].id===other.id,'older reports')
check(!(await call('older',{before:newest.reports[49].id},v.cookie)).reports.length,'private older reports')
return n
}

