"use client";

import { useState, useMemo, useEffect } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { format, subDays, startOfDay, endOfDay } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { isValidDate } from "@/lib/date-utils";

const DATE_RANGES = {
  "7D": { label: "Last 7 Days", days: 7 },
  "1M": { label: "Last Month", days: 30 },
  "3M": { label: "Last 3 Months", days: 90 },
  "6M": { label: "Last 6 Months", days: 180 },
  ALL: { label: "All Time", days: null },
};

export function AccountChart({ transactions }) {
  const [dateRange, setDateRange] = useState("1M"); // Default to "Last Month"
  const [mounted, setMounted] = useState(false);

  // Prevent hydration mismatch by only setting mounted state after client-side render
  useEffect(() => {
    setMounted(true);
  }, []);

  // Helper function to parse transaction date
  const parseTransactionDate = (transaction) => {
    if (!transaction) return null;
    
    let transactionDate = null;
    if (transaction.date) {
      if (transaction.date instanceof Date) {
        transactionDate = transaction.date;
      } else if (typeof transaction.date === "string") {
        // Handle ISO string dates
        transactionDate = new Date(transaction.date);
      }
    } else if (transaction.createdAt) {
      if (transaction.createdAt instanceof Date) {
        transactionDate = transaction.createdAt;
      } else if (typeof transaction.createdAt === "string") {
        transactionDate = new Date(transaction.createdAt);
      }
    }
    
    // Validate the parsed date
    if (transactionDate && !isNaN(transactionDate.getTime())) {
      return transactionDate;
    }
    
    return null;
  };

  // Helper function to group transactions by date
  const groupTransactionsByDate = (transactionsToGroup) => {
    const grouped = {};
    
    transactionsToGroup.forEach((transaction) => {
      const transactionDate = parseTransactionDate(transaction);
      if (!transactionDate) return;
      
      const dateKey = format(transactionDate, "MMM dd");
      if (!grouped[dateKey]) {
        grouped[dateKey] = { date: dateKey, income: 0, expense: 0 };
      }
      
      // Ensure amount is a number
      const amount = typeof transaction.amount === "number" 
        ? transaction.amount 
        : typeof transaction.amount === "string"
        ? parseFloat(transaction.amount) || 0
        : transaction.amount?.toNumber?.() || 0;
      
      if (transaction.type === "INCOME") {
        grouped[dateKey].income += amount;
      } else if (transaction.type === "EXPENSE") {
        grouped[dateKey].expense += amount;
      }
    });
    
    return grouped;
  };

  // Filter transactions based on selected date range
  const filteredTransactions = useMemo(() => {
    if (!transactions || !Array.isArray(transactions) || transactions.length === 0) {
      return [];
    }

    const range = DATE_RANGES[dateRange];
    
    // If "ALL" is selected (days is null), return all transactions
    if (range.days === null) {
      return transactions;
    }

    // Only calculate dates after component is mounted to prevent hydration mismatch
    if (!mounted) {
      return [];
    }

    // Otherwise, filter transactions within the last X days
    const now = new Date();
    const startDate = startOfDay(subDays(now, range.days));
    const endDate = endOfDay(now);

    return transactions.filter((t) => {
      const transactionDate = parseTransactionDate(t);
      if (!transactionDate) return false;
      
      // Check if date is within the specified range
      return transactionDate >= startDate && transactionDate <= endDate;
    });
  }, [transactions, dateRange, mounted]);

  // Group and prepare chart data from filtered transactions
  const filteredData = useMemo(() => {
    if (!filteredTransactions || filteredTransactions.length === 0) {
      return [];
    }

    // Group transactions by date using helper function
    const grouped = groupTransactionsByDate(filteredTransactions);

    // Convert to array and sort by date
    const sorted = Object.values(grouped).sort((a, b) => {
      // Parse the formatted date string back to a comparable format
      const currentYear = new Date().getFullYear();
      const dateA = new Date(a.date + ", " + currentYear);
      const dateB = new Date(b.date + ", " + currentYear);
      return dateA.getTime() - dateB.getTime();
    });
    
    return sorted;
  }, [filteredTransactions]);

  // Calculate totals for the selected period
  const totals = useMemo(() => {
    if (!filteredData || filteredData.length === 0) {
      return { income: 0, expense: 0 };
    }
    
    return filteredData.reduce(
      (acc, day) => ({
        income: acc.income + (day.income || 0),
        expense: acc.expense + (day.expense || 0),
      }),
      { income: 0, expense: 0 }
    );
  }, [filteredData]);

  // Check if we have transactions but they're all filtered out
  const hasTransactionsButFiltered = transactions && 
    Array.isArray(transactions) && 
    transactions.length > 0 && 
    filteredData.length === 0;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-7">
        <CardTitle className="text-base font-normal">
          Transaction Overview
        </CardTitle>
        <Select value={dateRange} onValueChange={setDateRange}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Select range" />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(DATE_RANGES).map(([key, { label }]) => (
              <SelectItem key={key} value={key}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent>
        <div className="flex justify-around mb-6 text-sm">
          <div className="text-center">
            <p className="text-muted-foreground">Total Income</p>
            <p className="text-lg font-bold text-green-500">
              ₹{totals.income.toFixed(2)}
            </p>
          </div>
          <div className="text-center">
            <p className="text-muted-foreground">Total Expenses</p>
            <p className="text-lg font-bold text-red-500">
              ₹{totals.expense.toFixed(2)}
            </p>
          </div>
          <div className="text-center">
            <p className="text-muted-foreground">Net</p>
            <p
              className={`text-lg font-bold ${
                totals.income - totals.expense >= 0
                  ? "text-green-500"
                  : "text-red-500"
              }`}>
              ₹{(totals.income - totals.expense).toFixed(2)}
            </p>
          </div>
        </div>
        <div className="h-[300px]">
          {filteredData.length === 0 ? (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <div className="text-center">
                <p className="text-lg font-medium">
                  {hasTransactionsButFiltered 
                    ? "No transactions in selected time range" 
                    : "No transactions found"}
                </p>
                <p className="text-sm">
                  {hasTransactionsButFiltered 
                    ? "Try selecting a different time range" 
                    : "Add transactions to see your financial activity"}
                </p>
              </div>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={filteredData}
                margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) => `₹${value}`}
                />
                <Tooltip
                  formatter={(value, name) => [
                    `₹${Number(value).toFixed(2)}`,
                    name === "Income" ? "Income" : "Expense"
                  ]}
                  labelFormatter={(label) => `Date: ${label}`}
                  contentStyle={{
                    backgroundColor: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "var(--radius)",
                  }}
                />
                <Legend />
                <Bar
                  dataKey="income"
                  name="Income"
                  stackId="a"
                  fill="#10b981"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="expense"
                  name="Expense"
                  stackId="a"
                  fill="#ef4444"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
