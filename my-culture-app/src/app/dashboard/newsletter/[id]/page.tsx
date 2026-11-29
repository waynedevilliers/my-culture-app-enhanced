import EditNewsletter from '@/views/admin/EditNewsletter.jsx';

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <EditNewsletter newsletterId={id} />;
}
