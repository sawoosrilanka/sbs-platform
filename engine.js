(function(root){
const branches=['Tangalle','Beliatta','Yamaha Showroom'];
const banks=['BOC','Commercial Bank','DFCC'];
const categories=['Stationery','Electricity','Water','Internet & Telephone','Salaries & Wages','Rent','Fuel & Transport','Courier','Maintenance','Advertising','Bank Charges','Loan Interest','Other Expenses'];
const rules=[['Stationery',/station|pen\b|paper|pencil|photocopy|printing|ලිපිද්‍රව්‍ය|පෑන්/i],['Electricity',/electric|light bill|current bill|විදුලි/i],['Water',/water bill|ජල/i],['Internet & Telephone',/internet|fiber|telephone|dialog|slt|phone bill/i],['Salaries & Wages',/salar|wage|padi|පඩි|වැටුප්/i],['Rent',/rent|kulu|කුලී/i],['Fuel & Transport',/petrol|diesel|fuel|transport|ඉන්ධන/i],['Courier',/courier|delivery/i],['Maintenance',/repair|mainten/i],['Advertising',/facebook|advert|poster|marketing/i],['Bank Charges',/bank charge|bank fee/i],['Loan Interest',/interest|පොලී/i]];
const money=v=>{let raw=String(v??'').replace(/,/g,'').trim();if(!raw)return 0;if(!/^-?(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(raw))return NaN;let neg=raw[0]==='-',parts=raw.replace(/^-/,'').split('.'),n=Number(parts[0]||0)*100+Number((parts[1]||'').padEnd(2,'0'));return Number.isSafeInteger(n)?(neg?-n:n):NaN;};
const acct=(name,branch)=>name+' · '+branch;
const isBank=a=>banks.some(b=>a.startsWith(b+' · '));
const types={pos:'POS daily summary',expense:'Cash / bank expense',income:'Other income',deposit:'Cash deposit',transfer:'Branch cash transfer',stocktransfer:'Stock transfer',bankSale:'Bank-transfer sale',cardSale:'Card sale',creditSale:'Credit sale',creditPayment:'Customer collection',purchase:'Stock purchase',supplierPayment:'Supplier payment',cheque:'Issue supplier cheque',cardSettlement:'Card settlement',opening:'Opening balance',count:'Cash count',loanReceived:'Loan received',loanRepayment:'Loan principal repayment',loanInterest:'Loan interest payment'};
function fresh(){return {schema:1,branches:[...branches],banks:[...banks],archivedBranches:[],archivedBanks:[],archivedCategories:[],months:['2026-12'],entries:[],audit:[],closed:[],categories:[...categories],rules:{},read:[],theme:'light'};}
function classify(s,state){const q=s.trim().toLowerCase();if(state.rules&&state.rules[q]&&state.categories.includes(state.rules[q]))return state.rules[q];const k=rules.find(r=>r[1].test(s))?.[0];return state.categories.includes(k)?k:'Uncategorized';}
function lines(e){
 const a=e.amount||0,b=e.branch,c=acct('Cash',b),bank=acct(e.bank||banks[0],b),p=e.payment==='bank'?bank:c,ar='Customer receivable · '+b+' · '+e.party,ap='Supplier payable · '+b+' · '+e.party,loan='Loan payable · '+b+' · '+e.party,card=acct('Card receivable',b),inv=acct('Inventory',b),l=[];
 const j=(d,cr,v)=>{if(v>0)l.push({account:d,debit:v,credit:0},{account:cr,debit:0,credit:v});};
 switch(e.type){
 case 'pos':j(c,'POS Sales',a);if(a-e.profit>=0)j('Cost of Goods Sold',inv,a-e.profit);else j(inv,'Cost of Goods Sold',e.profit-a);break;
 case 'expense':j('Expense: '+e.category,p,a);break;
 case 'income':j(p,'Other Income',a);break;
 case 'deposit':j(bank,c,a);break;
 case 'transfer':j(acct('Cash',e.target),c,a);break;
 case 'stocktransfer':j(acct('Inventory',e.target),inv,a);break;
 case 'bankSale':j(bank,c,a);break;
 case 'cardSale':j(card,c,a);j(card,'Card Surcharge',e.surcharge||0);break;
 case 'creditSale':j(ar,c,a);break;
 case 'creditPayment':j(p,ar,a);break;
 case 'purchase':j(inv,e.payment==='credit'?ap:p,a);break;
 case 'supplierPayment':j(ap,p,a);break;
 case 'loanReceived':j(p,loan,a);break;
 case 'loanRepayment':j(loan,p,a);break;
 case 'loanInterest':j('Expense: Loan Interest',p,a);break;
 case 'cheque':break;
 case 'chequeClear':j(ap,bank,a);break;
 case 'cardSettlement':j(bank,card,a);if(e.gross>a)j('Expense: Bank Charges',card,e.gross-a);else if(a>e.gross)j(card,'Other Income',a-e.gross);break;
 case 'opening':if(e.openAccount==='Customer receivable')j(ar,'Opening Equity',a);else if(e.openAccount==='Supplier payable')j('Opening Equity',ap,a);else if(e.openAccount==='Loan payable')j('Opening Equity',loan,a);else j(e.openAccount==='Cash'?c:e.openAccount==='Inventory'?inv:acct(e.openAccount,b),'Opening Equity',a);break;
 }
 return l;
}
function active(s){return s.entries.filter(e=>!e.void);}
function balances(es){let r={};es.forEach(e=>lines(e).forEach(x=>r[x.account]=(r[x.account]||0)+x.debit-x.credit));return r;}
function summary(es){let r=balances(es),sales=-(r['POS Sales']||0),cost=r['Cost of Goods Sold']||0,other=-(r['Other Income']||0)-(r['Card Surcharge']||0),expense=Object.entries(r).filter(([k])=>k.startsWith('Expense:')).reduce((s,[k,v])=>s+v,0);return {sales,cost,gross:sales-cost,other,expense,profit:sales-cost+other-expense,expenses:Object.entries(r).filter(([k,v])=>k.startsWith('Expense:')&&v).map(([k,v])=>[k.slice(9),v]).sort((a,b)=>b[1]-a[1])};}
function accountTotal(r,prefix){return Object.entries(r).filter(([k])=>k.startsWith(prefix)).reduce((s,[k,v])=>s+v,0);}
function chequeStatus(e,s,today){const clear=active(s).find(x=>x.type==='chequeClear'&&x.link===e.id);if(clear)return 'Cleared';if(e.status==='Returned'||e.status==='Cancelled')return e.status;if(!e.due)return 'Undated';return e.due<today?'Overdue':'Waiting';}
function branchMatch(e,b){return b==='All branches'||e.branch===b||(e.type==='transfer'||e.type==='stocktransfer')&&e.target===b;}
function validate(e,s){if(!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||!s.months.includes(e.date.slice(0,7)))return 'Create this month first.';if(!(s.branches||branches).includes(e.branch))return 'Choose a branch.';if(s.closed.includes(e.branch+'|'+e.date))return 'Reopen the day before entering transactions.';if((['deposit','bankSale','cardSettlement','cheque','chequeClear'].includes(e.type)||e.payment==='bank')&&!(s.banks||banks).includes(e.bank))return 'Choose a bank account.';if(!Number.isSafeInteger(e.amount)||e.amount<0||(e.amount===0&&!['pos','count','stocktransfer'].includes(e.type)))return 'Enter a valid amount.';
 if(e.type==='pos'&&(!Number.isSafeInteger(e.profit)||e.profit>e.amount))return 'POS gross profit cannot exceed sales.';
 if(e.type==='pos'&&active(s).some(x=>x.type==='pos'&&x.date===e.date&&x.branch===e.branch&&x.id!==e.id))return 'This branch already has a POS summary for this day. Void the old entry first.';
 if(e.type==='count'&&active(s).some(x=>x.type==='count'&&x.date===e.date&&x.branch===e.branch))return 'A cash count already exists. Void it first.';
 if(['creditSale','creditPayment','supplierPayment','cheque','chequeClear','loanReceived','loanRepayment','loanInterest'].includes(e.type)||e.type==='purchase'&&e.payment==='credit'||e.type==='opening'&&['Customer receivable','Supplier payable','Loan payable'].includes(e.openAccount)){if(!e.party?.trim())return 'Enter the customer, supplier or lender name.';}
 if(['transfer','stocktransfer'].includes(e.type)&&(!(s.branches||branches).includes(e.target)||e.target===e.branch))return 'Choose a different destination branch.';
 if(e.type==='cardSettlement'&&(!Number.isSafeInteger(e.gross)||e.gross<=0||e.amount>e.gross))return 'Expected settlement must be at least the actual amount.';
 if(e.type==='cheque'&&!e.ref?.trim())return 'Enter cheque number.';
 if(e.type==='cheque'&&active(s).some(x=>x.type==='cheque'&&x.bank===e.bank&&x.branch===e.branch&&x.ref===e.ref))return 'This cheque number is already registered for this account.';
 if(e.type==='chequeClear'&&active(s).some(x=>x.type==='chequeClear'&&x.link===e.link))return 'Cheque already cleared.';
 if(e.type==='opening'&&active(s).some(x=>x.type==='opening'&&x.branch===e.branch&&x.openAccount===e.openAccount&&(!['Customer receivable','Supplier payable','Loan payable'].includes(e.openAccount)||String(x.party||'').trim().toLowerCase()===String(e.party||'').trim().toLowerCase())&&x.id!==e.id))return 'An opening balance already exists for this account. Edit that entry instead.';
 if(['loanReceived','loanRepayment','loanInterest'].includes(e.type)&&!['cash','bank'].includes(e.payment))return 'Choose cash or bank.';
 if(e.type==='loanRepayment'){let key='Loan payable · '+e.branch+' · '+e.party,owed=-(balances(active(s).filter(x=>x.date<=e.date&&x.id!==e.id))[key]||0);if(e.amount>owed)return 'Principal repayment exceeds the recorded loan balance. Enter the original loan or verified opening liability first.';}
 if(e.type==='expense'&&!e.category)return 'Select a category.';
 return '';
}
function cashMovement(e,branch='All branches'){return lines(e).filter(x=>branch==='All branches'?x.account.startsWith('Cash · '):x.account===acct('Cash',branch)).reduce((v,x)=>v+x.debit-x.credit,0);}
function dailyCash(es,date,branch='All branches'){const items=es.filter(e=>!e.void&&e.date<=date),sum=xs=>xs.reduce((n,e)=>n+cashMovement(e,branch),0),prior=sum(items.filter(e=>e.date<date)),today=items.filter(e=>e.date===date),opening=prior+sum(today.filter(e=>e.type==='opening')),moves=today.filter(e=>e.type!=='opening').map(e=>cashMovement(e,branch));return {opening,inflow:moves.filter(x=>x>0).reduce((a,b)=>a+b,0),outflow:-moves.filter(x=>x<0).reduce((a,b)=>a+b,0),closing:sum(items)};}
const API={branches,banks,categories,types,fresh,money,acct,isBank,classify,lines,active,balances,summary,accountTotal,chequeStatus,branchMatch,validate,cashMovement,dailyCash};if(typeof module!=='undefined')module.exports=API;else root.Engine=API;
})(typeof window!=='undefined'?window:globalThis);
