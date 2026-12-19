import axios from "axios";

import { envConfig } from "@/lib/constants";
import { emailLogger } from "@/lib/constants";
import type { EmailRequest, EmailResponse } from "@/lib/interfaces";

class EmailClient {
  private apiUrl: string;
  private apiKey: string;

  constructor() {
    this.apiUrl = envConfig.EMAIL_SERVICE_URL;
    this.apiKey = envConfig.EMAIL_API_KEY;
  }

  async sendEmail(
    emailData: EmailRequest,
    requestId?: string,
  ): Promise<EmailResponse> {
    const currentRequestId = requestId || emailLogger.generateRequestId();
    const startTime = Date.now();

    try {
      // Validate configuration
      if (!this.apiKey) {
        const error = new Error("Email API key not configured");
        emailLogger.logError(
          currentRequestId,
          emailData.to_email,
          error,
          "CONFIGURATION",
        );
        throw error;
      }

      if (!this.apiUrl) {
        const error = new Error("Email service URL not configured");
        emailLogger.logError(
          currentRequestId,
          emailData.to_email,
          error,
          "CONFIGURATION",
        );
        throw error;
      }

      // Log API call
      emailLogger.logApiCall(currentRequestId, emailData.to_email, {
        apiUrl: this.apiUrl,
        subject: emailData.subject,
        hasApiKey: !!this.apiKey,
      });

      const baseUrl = this.apiUrl.replace(/\/+$/, "");
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-Chitthi-API-Key": this.apiKey,
        Authorization: `Bearer ${this.apiKey}`,
      };
      if (this.apiKey.startsWith("SG.")) {
        headers["X-SendGrid-API-Key"] = this.apiKey;
      } else if (this.apiKey.startsWith("xkeysib-")) {
        headers["X-Breevo-API-Key"] = this.apiKey;
      }

      const response = await axios.post(`${baseUrl}/send-email`, emailData, {
        headers,
        timeout: 10000, // 10 second timeout
      });

      const duration = Date.now() - startTime;

      // Log success with response details
      emailLogger.logSuccess(currentRequestId, emailData.to_email, duration, {
        httpStatus: response.status,
        responseData: response.data,
        subject: emailData.subject,
      });

      return {
        success: true,
        message: "Email sent successfully",
        requestId: currentRequestId,
      };
    } catch (error: any) {
      const duration = Date.now() - startTime;
      const timedOut =
        error.code === "ECONNABORTED" || error.code === "ETIMEDOUT";
      emailLogger.logError(
        currentRequestId,
        emailData.to_email,
        error,
        "API_CALL",
        {
          duration,
          httpStatus: error.response?.status,
          httpStatusText: error.response?.statusText,
          responseData: error.response?.data,
          subject: emailData.subject,
          apiUrl: this.apiUrl,
          isTimeout: timedOut,
          isNetworkError: !error.response,
        },
      );

      return {
        success: false,
        error:
          error.response?.data?.message ||
          error.message ||
          "Failed to send email",
        requestId: currentRequestId,
        ...(timedOut ? { timedOut: true } : {}),
      };
    }
  }

  async sendBulkEmails(emails: EmailRequest[]): Promise<EmailResponse[]> {
    const results = await Promise.allSettled(
      emails.map((email) => this.sendEmail(email)),
    );

    return results.map((result) =>
      result.status === "fulfilled"
        ? result.value
        : { success: false, error: "Failed to send email" },
    );
  }
}

export const emailClient = new EmailClient();
