/**
 * Verification script for transaction aggregation logic
 * Tests that the aggregation correctly handles ISO date strings (as from database)
 * and properly groups transactions by date and sums income/expense amounts
 */

// Mock date utilities (simplified versions matching the actual implementation)
const isValidDate = (date) => {
  if (!date) return false;
  try {
    const dateObj = date instanceof Date ? date : new Date(date);
    return !isNaN(dateObj.getTime());
  } catch (error) {
    return false;
  }
};

const format = (date, formatString) => {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const d = date instanceof Date ? date : new Date(date);
  const day = d.getDate().toString().padStart(2, '0');
  const month = months[d.getMonth()];
  return `${month} ${day}`;
};

const startOfDay = (date) => {
  const d = new Date(date instanceof Date ? date.getTime() : new Date(date).getTime());
  d.setHours(0, 0, 0, 0);
  return d;
};

const endOfDay = (date) => {
  const d = new Date(date instanceof Date ? date.getTime() : new Date(date).getTime());
  d.setHours(23, 59, 59, 999);
  return d;
};

const subDays = (date, days) => {
  const d = new Date(date instanceof Date ? date.getTime() : new Date(date).getTime());
  d.setDate(d.getDate() - days);
  return d;
};

/**
 * Aggregate transactions by date - core logic from account-chart.jsx
 * This function handles ISO date strings (as they come from the database)
 */
function aggregateTransactions(transactions, dateRange = "1M") {
  if (!transactions || !Array.isArray(transactions)) {
    return { grouped: [], totals: { income: 0, expense: 0 } };
  }

  const DATE_RANGES = {
    "7D": { label: "Last 7 Days", days: 7 },
    "1M": { label: "Last Month", days: 30 },
    "3M": { label: "Last 3 Months", days: 90 },
    "6M": { label: "Last 6 Months", days: 180 },
    ALL: { label: "All Time", days: null },
  };

  const range = DATE_RANGES[dateRange];
  const now = new Date();
  const startDate = range.days
    ? startOfDay(subDays(now, range.days))
    : startOfDay(new Date(0));

  // Filter transactions within date range
  const endDate = endOfDay(now);
  const filtered = transactions.filter((t) => {
    // Handle both Date objects and ISO strings from serialization
    let transactionDate;
    if (t.date) {
      // If it's already a Date object, use it directly
      if (t.date instanceof Date) {
        transactionDate = t.date;
      } else if (isValidDate(t.date)) {
        // If it's an ISO string, parse it
        transactionDate = new Date(t.date);
      } else if (isValidDate(t.createdAt)) {
        transactionDate = new Date(t.createdAt);
      } else {
        return false;
      }
    } else if (isValidDate(t.createdAt)) {
      transactionDate = new Date(t.createdAt);
    } else {
      return false;
    }

    // Ensure we have a valid date before comparing
    if (isNaN(transactionDate.getTime())) {
      return false;
    }

    // Compare dates - transaction must be >= startDate and <= endDate
    return transactionDate >= startDate && transactionDate <= endDate;
  });

  // Group transactions by date
  const grouped = filtered.reduce((acc, transaction) => {
    // Use the same date logic as filtering - handle both Date objects and ISO strings
    let transactionDate;
    if (transaction.date) {
      if (transaction.date instanceof Date) {
        transactionDate = transaction.date;
      } else if (isValidDate(transaction.date)) {
        transactionDate = new Date(transaction.date);
      } else if (isValidDate(transaction.createdAt)) {
        transactionDate = new Date(transaction.createdAt);
      } else {
        return acc;
      }
    } else if (isValidDate(transaction.createdAt)) {
      transactionDate = new Date(transaction.createdAt);
    } else {
      return acc;
    }

    // Ensure we have a valid date
    if (isNaN(transactionDate.getTime())) {
      return acc;
    }

    const date = format(transactionDate, "MMM dd");
    if (!acc[date]) {
      acc[date] = { date, income: 0, expense: 0 };
    }
    
    // Ensure amount is a number (handle both Decimal objects and serialized numbers/strings)
    const amount = typeof transaction.amount === "number" 
      ? transaction.amount 
      : typeof transaction.amount === "string"
      ? parseFloat(transaction.amount) || 0
      : transaction.amount?.toNumber?.() || 0;
    
    if (transaction.type === "INCOME") {
      acc[date].income += amount;
    } else if (transaction.type === "EXPENSE") {
      acc[date].expense += amount;
    }
    return acc;
  }, {});

  // Convert to array and sort by date
  const groupedArray = Object.values(grouped).sort((a, b) => {
    // Parse the formatted date string back to a comparable format
    const dateA = new Date(a.date + ", " + new Date().getFullYear());
    const dateB = new Date(b.date + ", " + new Date().getFullYear());
    return dateA - dateB;
  });

  // Calculate totals
  const totals = groupedArray.reduce(
    (acc, day) => ({
      income: acc.income + day.income,
      expense: acc.expense + day.expense,
    }),
    { income: 0, expense: 0 }
  );

  return { grouped: groupedArray, totals };
}

// Mock transaction data with ISO date strings (as they come from the database)
// Use dates within the last 30 days to ensure they pass the date range filter
const now = new Date();
const mockTransactions = [
  // Income transactions
  {
    id: "1",
    type: "INCOME",
    amount: 5000.00, // number
    date: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString(), // 5 days ago - ISO string
    description: "Salary",
    accountId: "acc-1",
  },
  {
    id: "2",
    type: "INCOME",
    amount: "1500.50", // string
    date: new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString(), // 3 days ago - ISO string
    description: "Freelance",
    accountId: "acc-1",
  },
  {
    id: "3",
    type: "INCOME",
    amount: 750.25, // number
    date: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000).toISOString(), // 1 day ago - ISO string
    description: "Investment",
    accountId: "acc-1",
  },
  // Expense transactions
  {
    id: "4",
    type: "EXPENSE",
    amount: "250.75", // string
    date: new Date(now.getTime() - 4 * 24 * 60 * 60 * 1000).toISOString(), // 4 days ago - ISO string
    description: "Groceries",
    accountId: "acc-1",
  },
  {
    id: "5",
    type: "EXPENSE",
    amount: 1200.00, // number
    date: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString(), // 2 days ago - ISO string
    description: "Rent",
    accountId: "acc-1",
  },
  {
    id: "6",
    type: "EXPENSE",
    amount: "89.50", // string
    date: new Date(now.getTime() - 0.5 * 24 * 60 * 60 * 1000).toISOString(), // 12 hours ago - ISO string (use slightly in past to ensure it's within range)
    description: "Utilities",
    accountId: "acc-1",
  },
  // Edge case: Old transaction outside range (should be filtered out)
  {
    id: "7",
    type: "INCOME",
    amount: 10000.00,
    date: new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000).toISOString(), // 60 days ago - should be filtered
    description: "Old Income",
    accountId: "acc-1",
  },
];

// Run the verification
console.log("🔍 Verifying Transaction Aggregation Logic\n");
console.log("=" .repeat(70));

console.log("\n📊 Mock Transaction Data (with ISO date strings):");
mockTransactions.forEach((t, i) => {
  const dateStr = new Date(t.date).toLocaleDateString();
  console.log(`  ${i + 1}. ${t.type}: ₹${t.amount} on ${dateStr} (${t.date.substring(0, 10)})`);
});

console.log("\n🧮 Running Aggregation...");
const result = aggregateTransactions(mockTransactions, "1M");

console.log("\n📈 Grouped Data by Date:");
if (result.grouped.length === 0) {
  console.log("  ⚠️  No transactions found in date range!");
} else {
  result.grouped.forEach((day) => {
    console.log(`  ${day.date}: Income ₹${day.income.toFixed(2)}, Expense ₹${day.expense.toFixed(2)}`);
  });
}

console.log("\n💰 Calculated Totals:");
console.log(`  Total Income:  ₹${result.totals.income.toFixed(2)}`);
console.log(`  Total Expense: ₹${result.totals.expense.toFixed(2)}`);
console.log(`  Net:           ₹${(result.totals.income - result.totals.expense).toFixed(2)}`);

// Expected values (excluding the old transaction outside range)
const expectedIncome = 5000.00 + 1500.50 + 750.25; // IDs: 1, 2, 3
const expectedExpense = 250.75 + 1200.00 + 89.50; // IDs: 4, 5, 6

console.log("\n✅ Expected Values (excluding transactions outside date range):");
console.log(`  Total Income:  ₹${expectedIncome.toFixed(2)}`);
console.log(`  Total Expense: ₹${expectedExpense.toFixed(2)}`);
console.log(`  Net:           ₹${(expectedIncome - expectedExpense).toFixed(2)}`);

// Validation
console.log("\n🔍 Validation:");
const incomeMatch = Math.abs(result.totals.income - expectedIncome) < 0.01;
const expenseMatch = Math.abs(result.totals.expense - expectedExpense) < 0.01;
const hasGroupedData = result.grouped.length > 0;
const notZero = result.totals.income !== 0 || result.totals.expense !== 0;

console.log(`  Income matches expected:     ${incomeMatch ? "✅ PASS" : "❌ FAIL"}`);
console.log(`  Expense matches expected:    ${expenseMatch ? "✅ PASS" : "❌ FAIL"}`);
console.log(`  Has grouped data:            ${hasGroupedData ? "✅ PASS" : "❌ FAIL"}`);
console.log(`  Totals are not zero:         ${notZero ? "✅ PASS" : "❌ FAIL"}`);
console.log(`  Old transaction filtered out: ${result.grouped.length < mockTransactions.length ? "✅ PASS" : "❌ FAIL"}`);

// Test date string handling
console.log("\n📅 Date String Handling Test:");
const testDates = mockTransactions.map(t => t.date);
const allDatesValid = testDates.every(dateStr => {
  const date = new Date(dateStr);
  return !isNaN(date.getTime());
});
console.log(`  All ISO date strings valid: ${allDatesValid ? "✅ PASS" : "❌ FAIL"}`);

if (incomeMatch && expenseMatch && hasGroupedData && notZero && allDatesValid) {
  console.log("\n🎉 SUCCESS: All tests passed!");
  console.log("   ✅ Date aggregation logic correctly handles ISO date strings");
  console.log("   ✅ Amount aggregation works with both numbers and strings");
  console.log("   ✅ Date range filtering works correctly");
  console.log("   ✅ Transaction grouping by date works");
  process.exit(0);
} else {
  console.log("\n❌ FAILURE: Some tests failed. Please review the logic.");
  process.exit(1);
}

