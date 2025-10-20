import { Metadata } from "next";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import PaymentGuideClient from "./payment-guide-client";

export const metadata: Metadata = {
  title: "支付引导 | 订单确认",
  description: "查看订单金额与收款方并了解支付步骤。"
};

function isValidAmount(value: string | undefined): boolean {
  if (!value) return false;
  return /^\d+(?:\.\d{1,2})?$/.test(value);
}

function sanitizeText(value: string | undefined): string | null {
  if (!value) return null;
  return value.trim().slice(0, 100);
}

async function getOrderDetails(searchParams: { [key: string]: string | string[] | undefined }) {
  const qp = (key: string) => (Array.isArray(searchParams[key]) ? searchParams[key]?.[0] : searchParams[key]) as string | undefined;
  const orderId = qp("orderId");
  const amount = qp("amount");
  const payee = qp("payee");

  const validAmount = isValidAmount(amount);
  const normalizedPayee = sanitizeText(payee);

  let status: "error" | "pending" | "ready" = "pending";
  let error: string | null = null;

  if (!orderId) {
    status = "error";
    error = "缺少订单编号。";
  } else if (!validAmount || !normalizedPayee) {
    status = "pending";
    error = !validAmount ? "订单金额无效。" : "收款方信息缺失。";
  } else {
    status = "ready";
  }

  return {
    orderId,
    amount: validAmount ? Number(amount).toFixed(2) : null,
    payee: normalizedPayee,
    status,
    error
  } as const;
}

export default async function PaymentGuidePage({
  searchParams
}: {
  searchParams?: { [key: string]: string | string[] | undefined };
}) {
  const details = await getOrderDetails(searchParams ?? {});

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-3xl px-4 py-8">
        <header className="mb-6">
          <h1 id="payment-guide-heading" className="text-3xl font-bold tracking-tight" aria-live="polite">
            支付前引导
          </h1>
          <p className="text-muted-foreground mt-2">请先核对订单信息，再按步骤完成支付。</p>
        </header>

        <Card role="region" aria-labelledby="payment-guide-heading">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              订单信息
              {details.status === "ready" ? (
                <Badge variant="default" aria-label="已就绪">已就绪</Badge>
              ) : details.status === "pending" ? (
                <Badge variant="secondary" aria-label="待确认">待确认</Badge>
              ) : (
                <Badge variant="destructive" aria-label="错误">错误</Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-muted-foreground">订单编号</dt>
                <dd className="text-base font-medium break-all">{details.orderId ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">应付金额</dt>
                <dd className="text-base font-semibold text-emerald-600">{details.amount ? `¥${details.amount}` : "—"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-sm text-muted-foreground">收款方</dt>
                <dd className="text-base font-medium">{details.payee ?? "—"}</dd>
              </div>
            </dl>

            {details.error && (
              <p className="mt-4 text-sm text-destructive" role="alert" aria-live="assertive">
                {details.error}
              </p>
            )}

            <Separator className="my-6" />

            <section aria-labelledby="steps-title">
              <h2 id="steps-title" className="sr-only">支付步骤</h2>
              <ol className="space-y-4">
                <li className="rounded-md border p-4">
                  <h3 className="font-medium">步骤一：确认订单信息</h3>
                  <p className="text-sm text-muted-foreground mt-1">请再次核对金额与收款方，确保无误后继续。</p>
                </li>
                <li className="rounded-md border p-4">
                  <h3 className="font-medium">步骤二：准备安全环境</h3>
                  <p className="text-sm text-muted-foreground mt-1">建议在可信网络环境下操作，避免在公共 Wi‑Fi 下输入敏感信息。</p>
                </li>
                <li className="rounded-md border p-4">
                  <h3 className="font-medium">步骤三：保持应用前台</h3>
                  <p className="text-sm text-muted-foreground mt-1">生成二维码后，请保持屏幕常亮，方便扫码或截屏保存。</p>
                </li>
                <li className="rounded-md border p-4">
                  <h3 className="font-medium">步骤四：完成支付并返回</h3>
                  <p className="text-sm text-muted-foreground mt-1">支付完成后将自动或手动返回本页面，系统将为您记录支付状态。</p>
                </li>
              </ol>
            </section>
          </CardContent>
          <CardFooter className="flex items-center justify-end">
            <PaymentGuideClient orderId={details.orderId ?? null} amount={details.amount} payee={details.payee} status={details.status} />
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
