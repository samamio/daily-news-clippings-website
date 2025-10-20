"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export interface PayNowButtonProps {
  orderId?: string;
  amount?: number | string;
  payee?: string;
  className?: string;
}

export default function PayNowButton({ orderId = "DEMO-ORDER-001", amount = "19.90", payee = "演示收款方", className }: PayNowButtonProps) {
  const params = new URLSearchParams({
    orderId: String(orderId),
    amount: typeof amount === "number" ? amount.toFixed(2) : String(amount),
    payee
  });

  return (
    <Button asChild className={className}>
      <Link href={`/payment/guide?${params.toString()}`} aria-label="前往支付引导" prefetch>
        立即付款
      </Link>
    </Button>
  );
}
