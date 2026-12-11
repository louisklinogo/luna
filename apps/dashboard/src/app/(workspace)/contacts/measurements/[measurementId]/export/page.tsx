import { redirect } from "next/navigation";

export default async function MeasurementExportRoute({
  params,
}: {
  params: Promise<{ measurementId: string }>;
}) {
  const { measurementId } = await params;
  redirect(`/contacts?measurementId=${encodeURIComponent(measurementId)}`);
}
