import type { OrderPaymentRecord, OrderRecord } from "@luna/database";

export async function downloadOrderDocument(workspaceName: string, order: OrderRecord, payment?: OrderPaymentRecord) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ format: "a4", unit: "mm" });
  const amount = (minor: number, currency = order.currency) => `${currency} ${(minor / 100).toFixed(2)}`;
  let y = 22;
  function line(text: string, size = 11) {
    pdf.setFontSize(size);
    for (const row of pdf.splitTextToSize(text, 170) as string[]) {
      if (y > 273) { pdf.addPage(); y = 22; }
      pdf.text(row, 20, y);
      y += size >= 18 ? 10 : 6;
    }
  }

  const reference = payment ? `RCPT-${payment.id}` : `INV-${order.orderNumber}`;
  pdf.setProperties({ title: payment ? "Payment receipt" : "Order invoice" });
  line(workspaceName);
  line(payment ? "Payment receipt" : "Order invoice", 24);
  line(reference);
  line(`Order: ${order.orderNumber}   |   Client: ${order.contactName}`);
  y += 5;
  if (payment) {
    line(`Received: ${payment.receivedAt.slice(0, 10)}`);
    line(`Method: ${payment.method.replaceAll("_", " ")}`);
    if (payment.reference) line(`Transaction reference: ${payment.reference}`);
    line(`Amount received: ${amount(payment.amountMinor, payment.currency)}`, 18);
  } else {
    line(`Order date: ${order.createdAt.slice(0, 10)}`);
    if (order.eventDate) line(`Event date: ${order.eventDate.slice(0, 10)}`);
    y += 4;
    for (const garment of order.garments) {
      line(`${garment.quantity} x ${garment.garmentType} at ${amount(garment.unitPriceMinor)} = ${amount(garment.quantity * garment.unitPriceMinor)}`);
    }
    y += 5;
    line(`Order total: ${amount(order.effectiveTotalMinor)}`);
    line(`Paid to date: ${amount(order.paidMinor)}`);
    line(`Balance due: ${amount(order.balanceMinor)}`, 18);
  }
  pdf.save(`${reference.replace(/[^a-z0-9_-]/gi, "-")}.pdf`);
}
