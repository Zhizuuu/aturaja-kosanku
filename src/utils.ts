import { Transaction, Budget } from './types';

export function parseRupiahInput(value: string | number): number {
  if (typeof value === 'number') return value;
  const numStr = value.toString().replace(/[^0-9]/g, '');
  const parsed = parseInt(numStr, 10);
  return isNaN(parsed) ? 0 : parsed;
}

export function formatRupiah(amount: number): string {
  return `Rp${amount.toLocaleString('id-ID')}`;
}

export function getTransactionsThisMonth(transactions: Transaction[]) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  return transactions.filter(t => {
    const txDate = new Date(t.date);
    return txDate.getFullYear() === year && txDate.getMonth() === month;
  });
}

export function getExpensesThisMonth(transactions: Transaction[]) {
  return getTransactionsThisMonth(transactions).filter(t => t.type === 'expense');
}

export function getIncomeThisMonth(transactions: Transaction[]) {
  return getTransactionsThisMonth(transactions).filter(t => t.type === 'income');
}

export function getExpensesByDay(transactions: Transaction[], lastNDays: number = 7) {
  const result: { day: string, amount: number, fullDate: string }[] = [];
  const now = new Date();
  // Ensure we compare midnight to midnight nicely
  const days = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  
  for (let i = lastNDays - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    result.push({
      day: days[d.getDay()],
      amount: 0,
      fullDate: d.toISOString().split('T')[0]
    });
  }

  transactions.filter(t => t.type === 'expense').forEach(t => {
    const dt = new Date(t.date);
    if (!isNaN(dt.getTime())) {
       const txDateStr = dt.toISOString().split('T')[0];
       const item = result.find(r => r.fullDate === txDateStr);
       if (item) {
         item.amount += t.amount;
       }
    }
  });
  
  return result;
}

export function getExpensesByCategory(transactions: Transaction[]) {
  const expenses = transactions.filter(t => t.type === 'expense');
  const catMap: Record<string, number> = {};
  expenses.forEach(e => {
    catMap[e.category] = (catMap[e.category] || 0) + e.amount;
  });
  return Object.entries(catMap)
    .map(([name, value]) => ({ name, value }))
    .filter(item => item.value > 0)
    .sort((a,b) => b.value - a.value);
}

export function getDailyBudgetSummary(transactions: Transaction[], balance: number, unfinishedBillsTotal: number) {
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const currentDay = now.getDate();
  const sisaHari = Math.max(1, daysInMonth - currentDay + 1);

  const budgetHarian = Math.max(0, Math.floor((balance - unfinishedBillsTotal) / sisaHari));
  
  const todayStr = now.toISOString().split('T')[0];
  const pengeluaranHariIni = transactions
    .filter(t => t.type === 'expense')
    .filter(t => {
       const d = new Date(t.date);
       return !isNaN(d.getTime()) && d.toISOString().split('T')[0] === todayStr;
    })
    .reduce((sum, t) => sum + t.amount, 0);
    
  const sisaHarian = budgetHarian - pengeluaranHariIni;
  
  return { budgetHarian, sisaHarian, sisaHari, pengeluaranHariIni };
}

export function getBudgetUsage(budgetCategories: Budget[], transactions: Transaction[]) {
  const expensesThisMonth = getExpensesThisMonth(transactions);
  return budgetCategories.map(b => {
    const spent = expensesThisMonth
      .filter(t => t.category.toLowerCase() === b.category.toLowerCase())
      .reduce((sum, t) => sum + t.amount, 0);
    return {
      ...b,
      spent
    };
  });
}
