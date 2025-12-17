// Inngest functions for recurring transactions, monthly reports, and budget alerts
import { GoogleGenerativeAI } from "@google/generative-ai";
import { inngest } from "./client";
import { db } from "@/lib/prisma";
import EmailTemplate from "@/emails/template";
import { sendEmail } from "@/actions/send-email";

export const processRecurringTransaction = inngest.createFunction(
  {
    id: "process-recurring-transaction",
    name: "Process Recurring Transaction",
    throttle: {
      limit: 10,
      period: "1m",
      key: "event.data.userId",
    },
  },
  { event: "transaction.recurring.process" },
  async ({ event, step }) => {
    if (!event?.data?.transactionId || !event?.data?.userId) {
      console.error("Invalid event data:", event);
      return { error: "Missing required event data" };
    }

    await step.run("process-transaction", async () => {
      const transaction = await db.transaction.findUnique({
        where: {
          id: event.data.transactionId,
          userId: event.data.userId,
        },
        include: {
          account: true,
        },
      });

      if (!transaction || !isTransactionDue(transaction)) return;

      await db.$transaction(async (tx) => {
        await tx.transaction.create({
          data: {
            type: transaction.type,
            amount: transaction.amount,
            description: `${transaction.description} (Recurring)`,
            date: new Date(),
            category: transaction.category,
            userId: transaction.userId,
            accountId: transaction.accountId,
            isRecurring: false,
          },
        });

        const balanceChange =
          transaction.type === "EXPENSE"
            ? -transaction.amount.toNumber()
            : transaction.amount.toNumber();

        await tx.account.update({
          where: { id: transaction.accountId },
          data: { balance: { increment: balanceChange } },
        });

        await tx.transaction.update({
          where: { id: transaction.id },
          data: {
            lastProcessed: new Date(),
            nextRecurringDate: calculateNextRecurringDate(
              new Date(),
              transaction.recurringInterval
            ),
          },
        });
      });
    });
  }
);

export const triggerRecurringTransactions = inngest.createFunction(
  {
    id: "trigger-recurring-transactions",
    name: "Trigger Recurring Transactions",
  },
  { cron: "0 0 * * *" },
  async ({ step }) => {
    const recurringTransactions = await step.run(
      "fetch-recurring-transactions",
      async () => {
        return await db.transaction.findMany({
          where: {
            isRecurring: true,
            status: "COMPLETED",
            OR: [
              { lastProcessed: null },
              {
                nextRecurringDate: {
                  lte: new Date(),
                },
              },
            ],
          },
        });
      }
    );

    if (recurringTransactions.length > 0) {
      const events = recurringTransactions.map((transaction) => ({
        name: "transaction.recurring.process",
        data: {
          transactionId: transaction.id,
          userId: transaction.userId,
        },
      }));

      await inngest.send(events);
    }

    return { triggered: recurringTransactions.length };
  }
);

async function generateFinancialInsights(stats, month) {
  if (!process.env.GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY is not configured");
    return [
      "Your highest expense category this month might need attention.",
      "Consider setting up a budget for better financial management.",
      "Track your recurring expenses to identify potential savings.",
    ];
  }

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const prompt = `
    Analyze this financial data and provide 3 concise, actionable insights.
    Focus on spending patterns and practical advice.
    Keep it friendly and conversational.

    Financial Data for ${month}:
    - Total Income: ₹${stats.totalIncome}
    - Total Expenses: ₹${stats.totalExpenses}
    - Net Income: ₹${stats.totalIncome - stats.totalExpenses}
    - Expense Categories: ${Object.entries(stats.byCategory)
      .map(([category, amount]) => `${category}: ₹${amount}`)
      .join(", ")}

    Format the response as a JSON array of strings, like this:
    ["insight 1", "insight 2", "insight 3"]
  `;

  try {
    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();
    const cleanedText = text.replace(/```(?:json)?\n?/g, "").trim();

    return JSON.parse(cleanedText);
  } catch (error) {
    console.error("Error generating insights:", error);
    return [
      "Your highest expense category this month might need attention.",
      "Consider setting up a budget for better financial management.",
      "Track your recurring expenses to identify potential savings.",
    ];
  }
}

export const generateMonthlyReports = inngest.createFunction(
  {
    id: "generate-monthly-reports",
    name: "Generate Monthly Reports",
  },
  { cron: "0 0 1 * *" },
  async ({ step }) => {
    const users = await step.run("fetch-users", async () => {
      return await db.user.findMany({
        include: { accounts: true },
      });
    });

    for (const user of users) {
      await step.run(`generate-report-${user.id}`, async () => {
        const lastMonth = new Date();
        lastMonth.setMonth(lastMonth.getMonth() - 1);

        const stats = await getMonthlyStats(user.id, lastMonth);
        const monthName = lastMonth.toLocaleString("default", {
          month: "long",
        });

        const insights = await generateFinancialInsights(stats, monthName);

        await sendEmail({
          to: user.email,
          subject: `Your Monthly Financial Report - ${monthName}`,
          react: EmailTemplate({
            userName: user.name,
            type: "monthly-report",
            data: {
              stats,
              month: monthName,
              insights,
            },
          }),
        });
      });
    }

    return { processed: users.length };
  }
);

async function checkBudgetLogic(step) {
  const budgets = await step.run("fetch-budgets", async () => {
    console.log("[Budget Alerts] Fetching all budgets...");
    return await db.budget.findMany({
      include: {
        user: {
          include: {
            accounts: {
              where: {
                isDefault: true,
              },
            },
          },
        },
      },
    });
  });

  console.log(`[Budget Alerts] Found ${budgets.length} budgets to check`);

  for (const budget of budgets) {
    const defaultAccount = budget.user.accounts[0];
    if (!defaultAccount) {
      console.log(`[Budget Alerts] Budget ${budget.id} has no default account, skipping`);
      continue;
    }

    await step.run(`check-budget-${budget.id}`, async () => {
      const startDate = new Date();
      startDate.setDate(1);
      startDate.setHours(0, 0, 0, 0);

      console.log(`[Budget Alerts] Checking budget ${budget.id} for user ${budget.user.email}`);
      console.log(`[Budget Alerts] Budget amount: ₹${budget.amount}`);
      console.log(`[Budget Alerts] Checking expenses from: ${startDate.toISOString()}`);

      const expenses = await db.transaction.aggregate({
        where: {
          userId: budget.userId,
          accountId: defaultAccount.id,
          type: "EXPENSE",
          date: {
            gte: startDate,
          },
        },
        _sum: {
          amount: true,
        },
      });

      const totalExpenses = expenses._sum.amount?.toNumber() || 0;
      const budgetAmount = typeof budget.amount === "object" && budget.amount?.toNumber
        ? budget.amount.toNumber()
        : Number(budget.amount);
      const percentageUsed = budgetAmount > 0 ? (totalExpenses / budgetAmount) * 100 : 0;

      console.log(`[Budget Alerts] Total expenses: ₹${totalExpenses}`);
      console.log(`[Budget Alerts] Percentage used: ${percentageUsed.toFixed(2)}%`);

      let threshold = null;
      let alertLevel = null;
      let subject = "";
      
      if (percentageUsed > 100) {
        threshold = ">100%";
        alertLevel = "critical";
        subject = `🚨 CRITICAL: Budget Exceeded - ${defaultAccount.name}`;
      } else if (percentageUsed >= 100) {
        threshold = "100%";
        alertLevel = "full";
        subject = `⚠️ Budget Fully Used - ${defaultAccount.name}`;
      } else if (percentageUsed >= 80) {
        threshold = "80%";
        alertLevel = "high";
        subject = `⚠️ Budget Warning - ${defaultAccount.name}`;
      } else if (percentageUsed >= 50) {
        threshold = "50%";
        alertLevel = "warning";
        subject = `📊 Budget Milestone - ${defaultAccount.name}`;
      }

      if (threshold) {
        console.log(`[Budget Alerts] Threshold ${threshold} crossed! Sending alert to ${budget.user.email}`);
        console.log(`[Budget Alerts] Alert level: ${alertLevel}`);

        const emailResult = await sendEmail({
          to: budget.user.email,
          subject,
          react: EmailTemplate({
            userName: budget.user.name,
            type: "budget-alert",
            data: {
              percentageUsed,
              threshold,
              alertLevel,
              budgetAmount: budgetAmount.toFixed(1),
              totalExpenses: totalExpenses.toFixed(1),
              accountName: defaultAccount.name,
            },
          }),
        });

        if (emailResult.success) {
          console.log(`[Budget Alerts] Email sent successfully to ${budget.user.email}`);
        } else {
          console.error(`[Budget Alerts] Failed to send email:`, emailResult.error);
        }

        await db.budget.update({
          where: { id: budget.id },
          data: { lastAlertSent: new Date() },
        });

        console.log(`[Budget Alerts] Updated lastAlertSent for budget ${budget.id}`);
      } else {
        console.log(`[Budget Alerts] No alert needed (${percentageUsed.toFixed(2)}% < 50%)`);
      }
    });
  }

  return { checked: budgets.length };
}

export const checkBudgetAlerts = inngest.createFunction(
  { 
    id: "check-budget-alerts",
    name: "Check Budget Alerts" 
  },
  { cron: "0 * * * *" },
  async ({ step }) => {
    console.log("[Budget Alerts] Scheduled check triggered");
    return await checkBudgetLogic(step);
  }
);

export const testBudgetAlerts = inngest.createFunction(
  {
    id: "test-budget-alerts",
    name: "Test Budget Alerts (Manual Trigger)",
  },
  { event: "test/trigger.budget" },
  async ({ step }) => {
    console.log("[Budget Alerts] Manual test trigger received");
    return await checkBudgetLogic(step);
  }
);

export const checkHighValueTransaction = inngest.createFunction(
  {
    id: "check-high-value-transaction",
    name: "Check High Value Transaction",
  },
  { event: "transaction/created" },
  async ({ event, step }) => {
    console.log("[High Value Alert] Transaction created event received");

    await step.run("check-transaction", async () => {
      const transaction = event.data?.transaction;
      if (!transaction) {
        console.log("[High Value Alert] No transaction data in event");
        return { skipped: true };
      }

      const amount = typeof transaction.amount === "number" 
        ? transaction.amount 
        : parseFloat(transaction.amount) || 0;
      const type = transaction.type;
      const threshold = 10000;

      console.log(`[High Value Alert] Transaction amount: ₹${amount}, type: ${type}`);

      if (type === "EXPENSE" && amount >= threshold) {
        console.log(`[High Value Alert] High-value transaction detected! Amount: ₹${amount}`);

        const user = await db.user.findUnique({
          where: { id: transaction.userId },
        });

        if (!user) {
          console.error("[High Value Alert] User not found for transaction");
          return { error: "User not found" };
        }

        const account = await db.account.findUnique({
          where: { id: transaction.accountId },
        });

        const emailResult = await sendEmail({
          to: user.email,
          subject: `🚨 High Value Transaction Alert - ₹${amount.toFixed(2)}`,
          react: EmailTemplate({
            userName: user.name,
            type: "high-value-transaction",
            data: {
              amount: amount.toFixed(2),
              description: transaction.description || "N/A",
              category: transaction.category || "N/A",
              date: transaction.date 
                ? new Date(transaction.date).toLocaleDateString()
                : new Date().toLocaleDateString(),
              accountName: account?.name || "N/A",
            },
          }),
        });

        if (emailResult.success) {
          console.log(`[High Value Alert] Email sent successfully to ${user.email}`);
        } else {
          console.error(`[High Value Alert] Failed to send email:`, emailResult.error);
        }

        return { sent: true, amount, userEmail: user.email };
      } else {
        console.log(`[High Value Alert] Transaction does not meet threshold (amount: ₹${amount}, type: ${type})`);
        return { skipped: true, reason: "Below threshold or not expense" };
      }
    });
  }
);

export const sendWelcomeEmail = inngest.createFunction(
  {
    id: "send-welcome-email",
    name: "Send Welcome Email",
  },
  { event: "account/created" },
  async ({ event, step }) => {
    console.log("[Welcome Email] Account created event received");

    await step.run("send-welcome", async () => {
      const account = event.data?.account;
      if (!account) {
        console.log("[Welcome Email] No account data in event");
        return { skipped: true };
      }

      const user = await db.user.findUnique({
        where: { id: account.userId },
      });

      if (!user) {
        console.error("[Welcome Email] User not found for account");
        return { error: "User not found" };
      }

      console.log(`[Welcome Email] Sending welcome email to ${user.email} for account ${account.name}`);

      const balance = typeof account.balance === "number"
        ? account.balance
        : parseFloat(account.balance) || 0;

      const emailResult = await sendEmail({
        to: user.email,
        subject: "Welcome to STASH Finance App! 🎉",
        react: EmailTemplate({
          userName: user.name,
          type: "welcome-email",
          data: {
            accountName: account.name,
            initialBalance: balance.toFixed(2),
          },
        }),
      });

      if (emailResult.success) {
        console.log(`[Welcome Email] Email sent successfully to ${user.email}`);
      } else {
        console.error(`[Welcome Email] Failed to send email:`, emailResult.error);
      }

      return { sent: true, userEmail: user.email, accountName: account.name };
    });
  }
);

function isNewMonth(lastAlertDate, currentDate) {
  return (
    lastAlertDate.getMonth() !== currentDate.getMonth() ||
    lastAlertDate.getFullYear() !== currentDate.getFullYear()
  );
}

function isTransactionDue(transaction) {
  if (!transaction.lastProcessed) return true;

  const today = new Date();
  const nextDue = new Date(transaction.nextRecurringDate);

  return nextDue <= today;
}

function calculateNextRecurringDate(date, interval) {
  const next = new Date(date);
  switch (interval) {
    case "DAILY":
      next.setDate(next.getDate() + 1);
      break;
    case "WEEKLY":
      next.setDate(next.getDate() + 7);
      break;
    case "MONTHLY":
      next.setMonth(next.getMonth() + 1);
      break;
    case "YEARLY":
      next.setFullYear(next.getFullYear() + 1);
      break;
  }
  return next;
}

async function getMonthlyStats(userId, month) {
  const startDate = new Date(month.getFullYear(), month.getMonth(), 1);
  const endDate = new Date(month.getFullYear(), month.getMonth() + 1, 0);

  const transactions = await db.transaction.findMany({
    where: {
      userId,
      date: {
        gte: startDate,
        lte: endDate,
      },
    },
  });

  return transactions.reduce(
    (stats, t) => {
      const amount = t.amount.toNumber();
      if (t.type === "EXPENSE") {
        stats.totalExpenses += amount;
        stats.byCategory[t.category] =
          (stats.byCategory[t.category] || 0) + amount;
      } else {
        stats.totalIncome += amount;
      }
      return stats;
    },
    {
      totalExpenses: 0,
      totalIncome: 0,
      byCategory: {},
      transactionCount: transactions.length,
    }
  );
}
