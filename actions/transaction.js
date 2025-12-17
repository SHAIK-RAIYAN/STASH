// Server actions for transaction management including receipt scanning with AI
"use server";

import aj from "@/lib/arcjet";
import { checkUser } from "@/lib/checkUser";
import { inngest } from "@/lib/inngest/client";
import { db } from "@/lib/prisma";
import { deepSerialize } from "@/lib/serialization";
import { request } from "@arcjet/next";
import { auth } from "@clerk/nextjs/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { revalidatePath } from "next/cache";

export async function createTransaction(data) {
  try {
    const { userId } = await auth();
    if (!userId) throw new Error("Unauthorized");

    const req = await request();

    const decision = await aj.protect(req, {
      userId,
      requested: 1,
    });

    if (decision.isDenied()) {
      if (decision.reason.isRateLimit()) {
        const { remaining, reset } = decision.reason;
        console.error({
          code: "RATE_LIMIT_EXCEEDED",
          details: {
            remaining,
            resetInSeconds: reset,
          },
        });

        throw new Error("Too many requests. Please try again later.");
      }

      throw new Error("Request blocked");
    }

    const user = await checkUser();
    if (!user) {
      throw new Error("User not found");
    }

    const account = await db.account.findUnique({
      where: {
        id: data.accountId,
        userId: user.id,
      },
    });

    if (!account) {
      throw new Error("Account not found");
    }

    const balanceChange = data.type === "EXPENSE" ? -data.amount : data.amount;
    const newBalance = account.balance.toNumber() + balanceChange;

    const transaction = await db.$transaction(async (tx) => {
      const newTransaction = await tx.transaction.create({
        data: {
          ...data,
          userId: user.id,
          nextRecurringDate:
            data.isRecurring && data.recurringInterval
              ? calculateNextRecurringDate(data.date, data.recurringInterval)
              : null,
        },
      });

      await tx.account.update({
        where: { id: data.accountId },
        data: { balance: newBalance },
      });

      return newTransaction;
    });

    revalidatePath("/dashboard");
    revalidatePath(`/account/${transaction.accountId}`);

    const serializedTransaction = deepSerialize(transaction);

    try {
      await inngest.send({
        name: "transaction/created",
        data: {
          transaction: serializedTransaction,
          userId: user.id,
        },
      });
      console.log(
        "[Transaction] Event sent to Inngest for transaction:",
        transaction.id
      );
    } catch (error) {
      console.error("[Transaction] Failed to send Inngest event:", error);
    }

    return { success: true, data: serializedTransaction };
  } catch (error) {
    throw new Error(error.message);
  }
}

export async function getTransaction(id) {
  const { userId } = await auth();
  if (!userId) throw new Error("Unauthorized");

  const user = await db.user.findUnique({
    where: { clerkUserId: userId },
  });

  if (!user) throw new Error("User not found");

  const transaction = await db.transaction.findUnique({
    where: {
      id,
      userId: user.id,
    },
  });

  if (!transaction) throw new Error("Transaction not found");

  return deepSerialize(transaction);
}

export async function updateTransaction(id, data) {
  try {
    const { userId } = await auth();
    if (!userId) throw new Error("Unauthorized");

    const user = await db.user.findUnique({
      where: { clerkUserId: userId },
    });

    if (!user) throw new Error("User not found");

    const originalTransaction = await db.transaction.findUnique({
      where: {
        id,
        userId: user.id,
      },
      include: {
        account: true,
      },
    });

    if (!originalTransaction) throw new Error("Transaction not found");

    const oldBalanceChange =
      originalTransaction.type === "EXPENSE"
        ? -originalTransaction.amount.toNumber()
        : originalTransaction.amount.toNumber();

    const newBalanceChange =
      data.type === "EXPENSE" ? -data.amount : data.amount;

    const netBalanceChange = newBalanceChange - oldBalanceChange;

    const transaction = await db.$transaction(async (tx) => {
      const updated = await tx.transaction.update({
        where: {
          id,
          userId: user.id,
        },
        data: {
          ...data,
          nextRecurringDate:
            data.isRecurring && data.recurringInterval
              ? calculateNextRecurringDate(data.date, data.recurringInterval)
              : null,
        },
      });

      await tx.account.update({
        where: { id: data.accountId },
        data: {
          balance: {
            increment: netBalanceChange,
          },
        },
      });

      return updated;
    });

    revalidatePath("/dashboard");
    revalidatePath(`/account/${data.accountId}`);

    return { success: true, data: deepSerialize(transaction) };
  } catch (error) {
    throw new Error(error.message);
  }
}

export async function getUserTransactions(query = {}) {
  try {
    const { userId } = await auth();
    if (!userId) throw new Error("Unauthorized");

    const user = await checkUser();
    if (!user) {
      throw new Error("User not found");
    }

    const transactions = await db.transaction.findMany({
      where: {
        userId: user.id,
        ...query,
      },
      include: {
        account: true,
      },
      orderBy: {
        date: "desc",
      },
    });

    return { success: true, data: transactions.map(deepSerialize) };
  } catch (error) {
    throw new Error(error.message);
  }
}

export async function scanReceipt(filePayload) {
  const prompt = `Analyze this receipt image and extract the following information in JSON format:
- Total amount (as a number, e.g., 25.50)
- Date (in ISO format: YYYY-MM-DD)
- Description or items purchased (brief summary)
- Merchant/store name
- Suggested category (must be one of these exact IDs: housing,transportation,groceries,utilities,entertainment,food,shopping,healthcare,education,personal,travel,insurance,gifts,bills,other-expense)

CRITICAL: Do not include markdown formatting, backticks, or 'json' labels. Return raw JSON only. Do not wrap the response in code blocks.

Respond with valid JSON in this exact format:
{
  "amount": 25.50,
  "date": "2024-01-15",
  "description": "string",
  "merchantName": "string",
  "category": "food"
}

If it's not a receipt, return an empty object: {}`;

  if (!process.env.GEMINI_API_KEY) {
    throw new Error(
      "Receipt scanning is not configured. Please contact support."
    );
  }

  const apiKeyPrefix = process.env.GEMINI_API_KEY.substring(0, 4);
  console.log(`[DEBUG] GEMINI_API_KEY prefix: ${apiKeyPrefix}...`);
  console.log(
    `[DEBUG] GEMINI_API_KEY length: ${process.env.GEMINI_API_KEY.length}`
  );

  if (!filePayload?.base64 || !filePayload?.mimeType) {
    throw new Error("Invalid image file. Please try again.");
  }

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  console.log(`[DEBUG] Using model: gemini-2.5-flash`);

  try {
    const result = await model.generateContent([
      {
        inlineData: {
          data: filePayload.base64,
          mimeType: filePayload.mimeType,
        },
      },
      prompt,
    ]);

    const response = await result.response;
    const text = response.text();

    const data = extractJSONFromResponse(text);
    return validateReceiptData(data);
  } catch (error) {
    console.error("[DEBUG] SCAN RECEIPT ERROR:", error.message);
    console.error("[DEBUG] Error stack:", error.stack);
    console.error("[DEBUG] Full error object:", error);

    const errorMessage = error.message || String(error);
    throw new Error(errorMessage);
  }
}

function calculateNextRecurringDate(startDate, interval) {
  const date = new Date(startDate);

  switch (interval) {
    case "DAILY":
      date.setDate(date.getDate() + 1);
      break;
    case "WEEKLY":
      date.setDate(date.getDate() + 7);
      break;
    case "MONTHLY":
      date.setMonth(date.getMonth() + 1);
      break;
    case "YEARLY":
      date.setFullYear(date.getFullYear() + 1);
      break;
  }

  return date;
}

function extractJSONFromResponse(text) {
  if (!text || typeof text !== "string") {
    throw new Error("Invalid response text");
  }

  let cleaned = text
    .trim()
    .replace(/```(?:json|JSON)?\s*/g, "")
    .replace(/```\s*/g, "")
    .trim();

  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");

  if (firstBrace === -1 || lastBrace === -1 || firstBrace >= lastBrace) {
    throw new Error("No valid JSON object found in response");
  }

  const jsonText = cleaned.substring(firstBrace, lastBrace + 1);

  try {
    return JSON.parse(jsonText);
  } catch (parseError) {
    throw new Error(`Failed to parse JSON: ${parseError.message}`);
  }
}

function validateReceiptData(data) {
  if (!data || typeof data !== "object" || Object.keys(data).length === 0) {
    throw new Error("Receipt not detected in image");
  }

  const amount = parseFloat(data.amount);
  if (isNaN(amount) || amount <= 0) {
    throw new Error("Invalid amount extracted from receipt");
  }

  const date = data.date ? new Date(data.date) : new Date();
  if (isNaN(date.getTime())) {
    throw new Error("Invalid date extracted from receipt");
  }

  const description =
    typeof data.description === "string" ? data.description : "";
  const category = typeof data.category === "string" ? data.category : "";
  const merchantName =
    typeof data.merchantName === "string" ? data.merchantName : "";

  return {
    amount,
    date,
    description,
    category,
    merchantName,
  };
}
