"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

type Status = "error" | "pending" | "ready";

export default function PaymentGuideClient({
  orderId,
  amount,
  payee,
  status
}: {
  orderId: string | null;
  amount: string | null;
  payee: string | null;
  status: Status;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const heading = document.getElementById("payment-guide-heading");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      (heading as HTMLElement).focus({ preventScroll: false });
    }
  }, []);

  const disabled = status !== "ready" || !orderId || !amount || !payee || loading;

  const handleClick = async () => {
    setLoading(true);
    try {
      // In a real app, this would request the backend to prepare a QR code session
      // and then redirect to the QR display route.
      const params = new URLSearchParams({ orderId: orderId!, amount: amount!, payee: payee! });
      router.push(`/payment/qr?${params.toString()}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      aria-disabled={disabled}
      aria-busy={loading}
    >
      {loading ? "正在生成…" : "我明白了，生成二维码"}
    </Button>
  );
}
