import { EmptyState, PageSectionHeader } from '@iam/ui';

export default function VendorSettingsPage() {
  return (
    <div className='flex flex-col'>
      <PageSectionHeader title='Settings' subtitle='Account & business preferences' />
      <EmptyState message='Coming soon.' />
    </div>
  );
}
