// Email template component for monthly reports, budget alerts, and test notifications
import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";

const PREVIEW_DATA = {
  monthlyReport: {
    userName: "John Doe",
    type: "monthly-report",
    data: {
      month: "December",
      stats: {
        totalIncome: 5000,
        totalExpenses: 3500,
        byCategory: {
          housing: 1500,
          groceries: 600,
          transportation: 400,
          entertainment: 300,
          utilities: 700,
        },
      },
      insights: [
        "Your housing expenses are 43% of your total spending - consider reviewing your housing costs.",
        "Great job keeping entertainment expenses under control this month!",
        "Setting up automatic savings could help you save 20% more of your income.",
      ],
    },
  },
  budgetAlert: {
    userName: "John Doe",
    type: "budget-alert",
    data: {
      percentageUsed: 85,
      budgetAmount: 4000,
      totalExpenses: 3400,
    },
  },
  testNotification: {
    userName: "John Doe",
    type: "test-notification",
    data: {
      message:
        "This is a test notification to verify your email settings are working correctly.",
    },
  },
};

export default function EmailTemplate({
  userName = "",
  type = "monthly-report",
  data = {},
}) {
  if (type === "monthly-report") {
    return (
      <Html>
        <Head />
        <Preview>Your Monthly Financial Report</Preview>
        <Body style={styles.body}>
          <Container style={styles.container}>
            <Heading style={styles.title}>Monthly Financial Report</Heading>

            <Text style={styles.text}>Hello {userName},</Text>
            <Text style={styles.text}>
              Here&rsquo;s your financial summary for {data?.month}:
            </Text>

            <Section style={styles.statsContainer}>
              <div style={styles.stat}>
                <Text style={styles.text}>Total Income</Text>
                <Text style={styles.heading}>₹{data?.stats.totalIncome}</Text>
              </div>
              <div style={styles.stat}>
                <Text style={styles.text}>Total Expenses</Text>
                <Text style={styles.heading}>₹{data?.stats.totalExpenses}</Text>
              </div>
              <div style={styles.stat}>
                <Text style={styles.text}>Net</Text>
                <Text style={styles.heading}>
                  ₹{data?.stats.totalIncome - data?.stats.totalExpenses}
                </Text>
              </div>
            </Section>

            {data?.stats?.byCategory && (
              <Section style={styles.section}>
                <Heading style={styles.heading}>Expenses by Category</Heading>
                {Object.entries(data?.stats.byCategory).map(
                  ([category, amount]) => (
                    <div key={category} style={styles.row}>
                      <Text style={styles.text}>{category}</Text>
                      <Text style={styles.text}>₹{amount}</Text>
                    </div>
                  )
                )}
              </Section>
            )}

            {data?.insights && (
              <Section style={styles.section}>
                <Heading style={styles.heading}>Stash Insights</Heading>
                {data.insights.map((insight, index) => (
                  <Text key={index} style={styles.text}>
                    • {insight}
                  </Text>
                ))}
              </Section>
            )}

            <Text style={styles.footer}>
              Thank you for using Stash. Keep tracking your finances for better
              financial health!
            </Text>
          </Container>
        </Body>
      </Html>
    );
  }

  if (type === "budget-alert") {
    const percentageUsed = data?.percentageUsed || 0;
    const threshold = data?.threshold || "50%";
    const alertLevel = data?.alertLevel || "warning";
    
    let title = "Budget Alert";
    let message = `You've used ${percentageUsed.toFixed(1)}% of your monthly budget.`;
    
    if (alertLevel === "critical") {
      title = "🚨 CRITICAL: Budget Exceeded";
      message = `⚠️ Your spending has exceeded your budget! You've used ${percentageUsed.toFixed(1)}% of your monthly budget.`;
    } else if (alertLevel === "full") {
      title = "⚠️ Budget Fully Used";
      message = `You've reached 100% of your monthly budget.`;
    } else if (alertLevel === "high") {
      title = "⚠️ Budget Warning";
      message = `You've used ${percentageUsed.toFixed(1)}% of your monthly budget.`;
    } else {
      title = "📊 Budget Milestone";
      message = `You've reached the ${threshold} milestone of your monthly budget.`;
    }

    return (
      <Html>
        <Head />
        <Preview>{title}</Preview>
        <Body style={styles.body}>
          <Container style={styles.container}>
            <Heading style={styles.title}>{title}</Heading>
            <Text style={styles.text}>Hello {userName},</Text>
            <Text style={styles.text}>{message}</Text>
            <Section style={styles.statsContainer}>
              <div style={styles.stat}>
                <Text style={styles.text}>Budget Amount</Text>
                <Text style={styles.heading}>₹{data?.budgetAmount}</Text>
              </div>
              <div style={styles.stat}>
                <Text style={styles.text}>Spent So Far</Text>
                <Text style={styles.heading}>₹{data?.totalExpenses}</Text>
              </div>
              <div style={styles.stat}>
                <Text style={styles.text}>Remaining</Text>
                <Text style={styles.heading}>
                  ₹{Math.max(0, data?.budgetAmount - data?.totalExpenses).toFixed(2)}
                </Text>
              </div>
            </Section>
            {data?.accountName && (
              <Text style={styles.text}>
                Account: {data.accountName}
              </Text>
            )}
          </Container>
        </Body>
      </Html>
    );
  }

  if (type === "high-value-transaction") {
    return (
      <Html>
        <Head />
        <Preview>🚨 High Value Transaction Alert</Preview>
        <Body style={styles.body}>
          <Container style={styles.container}>
            <Heading style={styles.title}>🚨 High Value Transaction Alert</Heading>
            <Text style={styles.text}>Hello {userName},</Text>
            <Text style={styles.text}>
              We detected a high-value expense transaction on your account.
            </Text>
            <Section style={styles.statsContainer}>
              <div style={styles.stat}>
                <Text style={styles.text}>Amount</Text>
                <Text style={styles.heading}>₹{data?.amount}</Text>
              </div>
              <div style={styles.stat}>
                <Text style={styles.text}>Description</Text>
                <Text style={styles.text}>{data?.description || "N/A"}</Text>
              </div>
              <div style={styles.stat}>
                <Text style={styles.text}>Category</Text>
                <Text style={styles.text}>{data?.category || "N/A"}</Text>
              </div>
              <div style={styles.stat}>
                <Text style={styles.text}>Date</Text>
                <Text style={styles.text}>{data?.date || "N/A"}</Text>
              </div>
              {data?.accountName && (
                <div style={styles.stat}>
                  <Text style={styles.text}>Account</Text>
                  <Text style={styles.text}>{data.accountName}</Text>
                </div>
              )}
            </Section>
            <Text style={styles.footer}>
              If you didn't make this transaction, please contact support immediately.
            </Text>
          </Container>
        </Body>
      </Html>
    );
  }

  if (type === "welcome-email") {
    return (
      <Html>
        <Head />
        <Preview>Welcome to STASH Finance App</Preview>
        <Body style={styles.body}>
          <Container style={styles.container}>
            <Heading style={styles.title}>Welcome to STASH! 🎉</Heading>
            <Text style={styles.text}>Hello {userName},</Text>
            <Text style={styles.text}>
              Thank you for creating your account with STASH. We're excited to help you manage your finances better!
            </Text>
            <Section style={styles.section}>
              <Heading style={styles.heading}>Getting Started</Heading>
              <Text style={styles.text}>
                • Track your income and expenses
              </Text>
              <Text style={styles.text}>
                • Set up budgets and get alerts
              </Text>
              <Text style={styles.text}>
                • Scan receipts automatically with AI
              </Text>
              <Text style={styles.text}>
                • Get insights into your spending patterns
              </Text>
            </Section>
            {data?.accountName && (
              <Section style={styles.statsContainer}>
                <div style={styles.stat}>
                  <Text style={styles.text}>Account Created</Text>
                  <Text style={styles.heading}>{data.accountName}</Text>
                </div>
                {data?.initialBalance !== undefined && (
                  <div style={styles.stat}>
                    <Text style={styles.text}>Initial Balance</Text>
                    <Text style={styles.heading}>₹{data.initialBalance}</Text>
                  </div>
                )}
              </Section>
            )}
            <Text style={styles.footer}>
              Start tracking your finances today and take control of your financial future!
            </Text>
          </Container>
        </Body>
      </Html>
    );
  }

  if (type === "test-notification") {
    return (
      <Html>
        <Head />
        <Preview>Test Notification - Stash Finance App</Preview>
        <Body style={styles.body}>
          <Container style={styles.container}>
            <Heading style={styles.title}>Test Notification</Heading>
            <Text style={styles.text}>Hello {userName},</Text>
            <Text style={styles.text}>
              {data?.message ||
                "This is a test notification to verify your email settings are working correctly."}
            </Text>
            <Section style={styles.statsContainer}>
              <div style={styles.stat}>
                <Text style={styles.text}>
                  ✅ Email notifications are working properly
                </Text>
              </div>
            </Section>
            <Text style={styles.footer}>
              Thank you for using <Stash></Stash>. Your notification settings are
              configured correctly!
            </Text>
          </Container>
        </Body>
      </Html>
    );
  }
}

const styles = {
  body: {
    backgroundColor: "#f6f9fc",
    fontFamily: "-apple-system, sans-serif",
  },
  container: {
    backgroundColor: "#ffffff",
    margin: "0 auto",
    padding: "20px",
    borderRadius: "5px",
    boxShadow: "0 2px 4px rgba(0, 0, 0, 0.1)",
  },
  title: {
    color: "#1f2937",
    fontSize: "32px",
    fontWeight: "bold",
    textAlign: "center",
    margin: "0 0 20px",
  },
  heading: {
    color: "#1f2937",
    fontSize: "20px",
    fontWeight: "600",
    margin: "0 0 16px",
  },
  text: {
    color: "#4b5563",
    fontSize: "16px",
    margin: "0 0 16px",
  },
  section: {
    marginTop: "32px",
    padding: "20px",
    backgroundColor: "#f9fafb",
    borderRadius: "5px",
    border: "1px solid #e5e7eb",
  },
  statsContainer: {
    margin: "32px 0",
    padding: "20px",
    backgroundColor: "#f9fafb",
    borderRadius: "5px",
  },
  stat: {
    marginBottom: "16px",
    padding: "12px",
    backgroundColor: "#fff",
    borderRadius: "4px",
    boxShadow: "0 1px 2px rgba(0, 0, 0, 0.05)",
  },
  row: {
    display: "flex",
    justifyContent: "space-between",
    padding: "12px 0",
    borderBottom: "1px solid #e5e7eb",
  },
  footer: {
    color: "#6b7280",
    fontSize: "14px",
    textAlign: "center",
    marginTop: "32px",
    paddingTop: "16px",
    borderTop: "1px solid #e5e7eb",
  },
};
