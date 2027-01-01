const flowTypeOf = (row) => row.flowType || row.flow_type || row.type
  || (row.inc ? "INCOME" : row.credit ? "CREDIT_PAYMENT" : "EXPENSE");

const isArchived = (row) => row.archived === true || Number(row.is_archived) === 1;

export const walletEntryIsPaid = (row) => {
  if (typeof row.paid === "boolean") return row.paid;
  if (row.is_paid != null) return Number(row.is_paid) === 1;
  return !["BILL", "CREDIT_PAYMENT"].includes(flowTypeOf(row));
};

const amountOf = (row) => {
  const amount = Number(row.amount ?? row.amt);
  return Number.isFinite(amount) ? amount : 0;
};

export const calculateWalletState = (ledger, openingCredit = 0, creditPaid = 0) => {
  const active = ledger.filter((row) => row && !isArchived(row));
  const settled = active.filter(walletEntryIsPaid);
  const isCreditPayment = (row) => flowTypeOf(row) === "CREDIT_PAYMENT" || row.credit === true;
  const income = settled
    .filter((row) => flowTypeOf(row) === "INCOME" || (row.flowType == null && row.inc === true))
    .reduce((total, row) => total + amountOf(row), 0);
  const expenses = settled
    .filter((row) => ["EXPENSE", "BILL", "CREDIT_PAYMENT"].includes(flowTypeOf(row)) || row.flowType == null && row.inc === false)
    .reduce((total, row) => total + amountOf(row), 0);
  const creditUsed = active
    .filter(isCreditPayment)
    .reduce((total, row) => total + amountOf(row), 0);
  const cashBalance = income - expenses;
  const creditDue = Math.max(0, Number(openingCredit) + creditUsed - Number(creditPaid));
  const bills = active
    .filter((row) => ["BILL", "CREDIT_PAYMENT"].includes(flowTypeOf(row)) && !walletEntryIsPaid(row))
    .map((row) => ({
      ...row,
      title: row.title || row.name,
      amount: row.amount ?? row.amt,
      flowType: flowTypeOf(row),
    }))
    .sort((left, right) => Number(left.due_epoch || 0) - Number(right.due_epoch || 0));
  const recentTransactions = [...settled]
    .filter((row) => ["INCOME", "EXPENSE", "BILL", "CREDIT_PAYMENT"].includes(flowTypeOf(row)))
    .reverse()
    .map((row) => ({
      ...row,
      title: row.title || row.name,
      amount: row.amount ?? row.amt,
      flowType: flowTypeOf(row),
    }));

  return {
    cashBalance,
    creditDue,
    netWorth: cashBalance - creditDue,
    bills,
    recentTransactions,
  };
};
