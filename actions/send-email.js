// Server action for sending emails via Resend API
"use server";

import { Resend } from "resend";

export async function sendEmail({ to, subject, react }) {
  if (!process.env.RESEND_API_KEY) {
    console.error("RESEND_API_KEY is not configured");
    return { 
      success: false, 
      error: new Error("RESEND_API_KEY is not configured. Please set it in your environment variables.") 
    };
  }

  const resend = new Resend(process.env.RESEND_API_KEY);

  try {
    if (!to || (typeof to === "string" && !to.trim())) {
      throw new Error("Email recipient (to) is required");
    }

    if (!subject || (typeof subject === "string" && !subject.trim())) {
      throw new Error("Email subject is required");
    }

    const data = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "Finance App <onboarding@resend.dev>",
      to: Array.isArray(to) ? to : [to],
      subject,
      react,
    });

    console.log("Email sent successfully to:", to);
    console.log("Email ID:", data?.id);
    console.log("Email subject:", subject);
    return { success: true, data };
  } catch (error) {
    console.error("Failed to send email to", to, ":", error);
    const errorMessage = error instanceof Error 
      ? error.message 
      : typeof error === "object" && error !== null
      ? JSON.stringify(error)
      : String(error);
    
    return { 
      success: false, 
      error: new Error(`Failed to send email: ${errorMessage}`) 
    };
  }
}
