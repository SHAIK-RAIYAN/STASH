/**
 * Test script to verify account chart aggregation logic
 * This script tests the fixed logic that handles Decimal objects, strings, and numbers
 */

// Mock date utilities (simplified versions)
const isValidDate = (date) => {
  if (!date) return false;
  try {
    const dateObj = new Date(date);
    return !isNaN(dateObj.getTime());
  } catch (error) {
    return false;
  }
};

const format = (date, formatString) => {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const d = new Date(date);
  const day = d.getDate().toString().padStart(2, '0');
  const month = months[d.getMonth()];
  return `${month} ${day}`;
};

const startOfDay = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const endOfDay = (date) => {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
};

const subDays = (date, days) => {
  const d = new Date(date);
  d.setDate(d.getDate() - days);
  return d;
};

// Mock transaction data with different amount types
const mockTransactions = [
  // Test case 1: Numbers (normal case)
  {
    id: "1",
    type: "INCOME",
    amount: 1000.50, // number
    date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
    description: "Salary",
  },
  {
    id: "2",
    type: "EXPENSE",
    amount: 250.75, // number
    date: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000), // 4 days ago
    description: "Groceries",
  },
  // Test case 2: Strings (serialized from database)
  {
    id: "3",
    type: "INCOME",
    amount: "500.25", // string
    date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
    description: "Freelance",
  },
  {
    id: "4",
    type: "EXPENSE",
    amount: "150.00", // string
    date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
    description: "Utilities",
  },
  // Test case 3: Decimal-like objects (Prisma Decimal)
  {
    id: "5",
    type: "INCOME",
    amount: { toNumber: () => 750.80 }, // Decimal-like object
    date: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000), // 1 day ago
    description: "Investment",
  },
  {
    id: "6",
    type: "EXPENSE",
    amount: { toNumber: () => 300.50 }, // Decimal-like object
    date: new Date(), // today
    description: "Shopping",
  },
  // Test case 4: Edge cases
  {
    id: "7",
    type: "EXPENSE",
    amount: "0", // zero string
    date: new Date(),
    description: "Free item",
  },
  {
    id: "8",
    type: "INCOME",
    amount: 0, // zero number
    date: new Date(),
    description: "No income",
  },
];

// Copy the aggregation logic from account-chart.jsx
function aggregateTransactions(transactions, dateRange = "1M") {
  if (!transactions || !Array.isArray(transactions)) {
    return [];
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
  const filtered = transactions.filter((t) => {
    let transactionDate;
    if (isValidDate(t.date)) {
      transactionDate = new Date(t.date);
    } else if (isValidDate(t.createdAt)) {
      transactionDate = new Date(t.createdAt);
    } else {
      return false;
    }

    return transactionDate >= startDate && transactionDate <= endOfDay(now);
  });

  // Group transactions by date
  const grouped = filtered.reduce((acc, transaction) => {
    let transactionDate;
    if (isValidDate(transaction.date)) {
      transactionDate = new Date(transaction.date);
    } else if (isValidDate(transaction.createdAt)) {
      transactionDate = new Date(transaction.createdAt);
    } else {
      return acc;
    }

    const date = format(transactionDate, "MMM dd");
    if (!acc[date]) {
      acc[date] = { date, income: 0, expense: 0 };
    }
    
    // FIXED LOGIC: Ensure amount is a number (handle both Decimal objects and serialized numbers/strings)
    const amount = typeof transaction.amount === "number" 
      ? transaction.amount 
      : typeof transaction.amount === "string"
      ? parseFloat(transaction.amount) || 0
      : transaction.amount?.toNumber?.() || 0;
    
    if (transaction.type === "INCOME") {
      acc[date].income += amount;
    } else {
      acc[date].expense += amount;
    }
    return acc;
  }, {});

  // Convert to array and sort by date
  return Object.values(grouped).sort((a, b) => {
    const dateA = new Date(a.date + ", " + new Date().getFullYear());
    const dateB = new Date(b.date + ", " + new Date().getFullYear());
    return dateA - dateB;
  });
}

// Calculate totals
function calculateTotals(filteredData) {
  return filteredData.reduce(
    (acc, day) => ({
      income: acc.income + day.income,
      expense: acc.expense + day.expense,
    }),
    { income: 0, expense: 0 }
  );
}

// Run the test
console.log("🧪 Testing Account Chart Aggregation Logic\n");
console.log("=" .repeat(60));

// Test the aggregation
const filteredData = aggregateTransactions(mockTransactions, "1M");
const totals = calculateTotals(filteredData);

console.log("\n📊 Filtered Data (grouped by date):");
console.log(JSON.stringify(filteredData, null, 2));

console.log("\n💰 Calculated Totals:");
console.log(`  Income:  ₹${totals.income.toFixed(2)}`);
console.log(`  Expense: ₹${totals.expense.toFixed(2)}`);
console.log(`  Net:     ₹${(totals.income - totals.expense).toFixed(2)}`);

// Expected values based on mock data
const expectedIncome = 1000.50 + 500.25 + 750.80 + 0; // IDs: 1, 3, 5, 8
const expectedExpense = 250.75 + 150.00 + 300.50 + 0; // IDs: 2, 4, 6, 7

console.log("\n✅ Expected Values:");
console.log(`  Income:  ₹${expectedIncome.toFixed(2)}`);
console.log(`  Expense: ₹${expectedExpense.toFixed(2)}`);
console.log(`  Net:     ₹${(expectedIncome - expectedExpense).toFixed(2)}`);

// Validation
console.log("\n🔍 Validation:");
const incomeMatch = Math.abs(totals.income - expectedIncome) < 0.01;
const expenseMatch = Math.abs(totals.expense - expectedExpense) < 0.01;
const notZero = totals.income !== 0 || totals.expense !== 0;

console.log(`  Income matches expected: ${incomeMatch ? "✅ PASS" : "❌ FAIL"}`);
console.log(`  Expense matches expected: ${expenseMatch ? "✅ PASS" : "❌ FAIL"}`);
console.log(`  Totals are not zero: ${notZero ? "✅ PASS" : "❌ FAIL"}`);

if (incomeMatch && expenseMatch && notZero) {
  console.log("\n🎉 SUCCESS: All tests passed! Chart logic is working correctly.");
  console.log("   The fix properly handles numbers, strings, and Decimal objects.");
  process.exit(0);
} else {
  console.log("\n❌ FAILURE: Some tests failed. Please check the logic.");
  process.exit(1);
}

