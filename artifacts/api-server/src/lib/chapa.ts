/**
 * Chapa API client
 * Docs: https://developer.chapa.co/docs
 *
 * All amounts are in ETB.
 * Set CHAPA_SECRET_KEY in .env — use test key (CHASECK_TEST-...) for dev.
 */

import { createHmac } from "crypto";
import { logger } from "./logger";

const BASE_URL = "https://api.chapa.co/v1";

function secretKey(): string {
  const key = process.env.CHAPA_SECRET_KEY;
  if (!key) throw new Error("CHAPA_SECRET_KEY environment variable is not set");
  return key;
}

// ── Types ────────────────────────────────────────────────────────────────────

export interface ChapaInitializeParams {
  amount: number;
  currency?: string;
  email: string;
  firstName: string;
  lastName: string;
  txRef: string;
  callbackUrl?: string;
  returnUrl?: string;
  meta?: Record<string, unknown>;
}

export interface ChapaInitializeResult {
  checkoutUrl: string;
  txRef: string;
}

export interface ChapaTransferParams {
  accountName: string;
  accountNumber: string;
  bankCode: string;
  amount: number;
  currency?: string;
  reference: string;   // idempotency key — unique per transfer
  beneficiaryName: string;
}

export interface ChapaTransferResult {
  reference: string;
  status: string;
}

export interface ChapaWebhookPayload {
  event: string;
  tx_ref: string;
  status: string;
  amount: string;
  currency: string;
  [key: string]: unknown;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

async function chapaPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${secretKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await res.json() as any;

  if (!res.ok || data.status === "failed") {
    const msg = data.message ?? data.error ?? `Chapa API error ${res.status}`;
    logger.error({ path, status: res.status, data }, "Chapa API call failed");
    throw new Error(msg);
  }

  return data as T;
}

// ── Initialize payment (buyer checkout) ─────────────────────────────────────

export async function chapaInitialize(params: ChapaInitializeParams): Promise<ChapaInitializeResult> {
  const body = {
    amount: params.amount.toFixed(2),
    currency: params.currency ?? "ETB",
    email: params.email,
    first_name: params.firstName,
    last_name: params.lastName,
    tx_ref: params.txRef,
    callback_url: params.callbackUrl,
    return_url: params.returnUrl,
    customization: {
      title: "AgroEthiopia Payment",
      description: "Secure escrow payment for agricultural produce",
    },
    meta: params.meta ?? {},
  };

  const result = await chapaPost<{ data: { checkout_url: string } }>("/transaction/initialize", body);

  return {
    checkoutUrl: result.data.checkout_url,
    txRef: params.txRef,
  };
}

// ── Verify a transaction (optional — use webhook primarily) ──────────────────

export async function chapaVerify(txRef: string): Promise<{ status: string; amount: number }> {
  const res = await fetch(`${BASE_URL}/transaction/verify/${encodeURIComponent(txRef)}`, {
    headers: { "Authorization": `Bearer ${secretKey()}` },
  });
  const data = await res.json() as any;
  return {
    status: data.data?.status ?? "failed",
    amount: parseFloat(data.data?.amount ?? "0"),
  };
}

// ── Transfer (payout to farmer / transporter) ────────────────────────────────

export async function chapaTransfer(params: ChapaTransferParams): Promise<ChapaTransferResult> {
  const body = {
    account_name: params.accountName,
    account_number: params.accountNumber,
    bank_code: params.bankCode,
    amount: params.amount.toFixed(2),
    currency: params.currency ?? "ETB",
    reference: params.reference,
    beneficiary_name: params.beneficiaryName,
  };

  const result = await chapaPost<{ data: { reference: string; status: string } }>("/transfers", body);

  return {
    reference: result.data.reference ?? params.reference,
    status: result.data.status ?? "pending",
  };
}

// ── Webhook signature verification ───────────────────────────────────────────

/**
 * Chapa sends a SHA-256 HMAC signature in the `x-chapa-signature` header.
 * Verify it against the raw request body using CHAPA_WEBHOOK_SECRET.
 */
export function verifyChapaWebhookSignature(rawBody: string, signature: string): boolean {
  const secret = process.env.CHAPA_WEBHOOK_SECRET ?? process.env.CHAPA_SECRET_KEY;
  if (!secret) return false;

  const expected = createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");

  // Constant-time comparison to prevent timing attacks
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  }
  return diff === 0;
}

// ── SMS mock (replace with Twilio / Africa's Talking in production) ──────────

export function sendSmsNotification(phone: string | null, message: string): void {
  if (!phone) return;
  // In production: call Africa's Talking or Twilio here
  logger.info({ phone, message }, "[SMS] Notification sent (mock)");
}
